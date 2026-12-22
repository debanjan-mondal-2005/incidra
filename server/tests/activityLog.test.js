import { afterEach, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import app from "../src/app.js";
import ActivityLog from "../src/models/ActivityLog.js";
import Incident from "../src/models/Incident.js";
import Service from "../src/models/Service.js";
import User from "../src/models/User.js";
import { clearRevokedTokens } from "../src/utils/tokenBlacklist.js";

const startTestServer = (expressApp) => {
    return new Promise((resolve) => {
        const server = expressApp.listen(0, () => {
            const { port } = server.address();
            resolve({
                server,
                baseUrl: `http://127.0.0.1:${port}`
            });
        });
    });
};

const stopTestServer = (server) => {
    return new Promise((resolve, reject) => {
        server.close((error) => {
            if (error) {
                reject(error);
                return;
            }
            resolve();
        });
    });
};

describe("Activity Logs API", () => {
    let server;
    let baseUrl;
    let adminUser;
    let engineerUser;
    let adminToken;
    let engineerToken;
    const originalJwtSecret = process.env.JWT_SECRET;

    beforeEach(async () => {
        process.env.JWT_SECRET = "test-jwt-secret-key-for-incidra";
        clearRevokedTokens();

        adminUser = new User({
            _id: new mongoose.Types.ObjectId(),
            name: "Admin User",
            email: "admin@incidra.io",
            passwordHash: "hash",
            role: "admin",
            isActive: true
        });

        engineerUser = new User({
            _id: new mongoose.Types.ObjectId(),
            name: "Engineer User",
            email: "engineer@incidra.io",
            passwordHash: "hash",
            role: "engineer",
            isActive: true
        });

        adminToken = jwt.sign({ sub: adminUser._id.toString(), role: "admin" }, process.env.JWT_SECRET, { expiresIn: "1h" });
        engineerToken = jwt.sign({ sub: engineerUser._id.toString(), role: "engineer" }, process.env.JWT_SECRET, { expiresIn: "1h" });

        mock.method(User, "findById", async (id) => {
            const idStr = id?.toString();
            if (idStr === adminUser._id.toString()) {
                return adminUser;
            }
            if (idStr === engineerUser._id.toString()) {
                return engineerUser;
            }
            return null;
        });

        const started = await startTestServer(app);
        server = started.server;
        baseUrl = started.baseUrl;
    });

    afterEach(async () => {
        mock.restoreAll();
        clearRevokedTokens();
        if (originalJwtSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = originalJwtSecret;
        }
        await stopTestServer(server);
    });

    it("rejects unauthenticated access and keeps activity logs read-only", async () => {
        const id = new mongoose.Types.ObjectId().toString();
        const unauthResponses = await Promise.all([
            fetch(`${baseUrl}/api/activity-logs`),
            fetch(`${baseUrl}/api/activity-logs/${id}`),
            fetch(`${baseUrl}/api/activity-logs/incident/${id}`),
            fetch(`${baseUrl}/api/activity-logs/service/${id}`),
            fetch(`${baseUrl}/api/activity-logs/user/${id}`)
        ]);

        for (const response of unauthResponses) {
            assert.equal(response.status, 401);
        }

        const writeResponses = await Promise.all([
            fetch(`${baseUrl}/api/activity-logs`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
                body: JSON.stringify({})
            }),
            fetch(`${baseUrl}/api/activity-logs/${id}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${adminToken}` }
            })
        ]);

        for (const response of writeResponses) {
            assert.equal(response.status, 404);
        }
    });

    it("automatically records user registration, login, service, and incident activities", async () => {
        const recorded = [];
        mock.method(ActivityLog, "create", async (data) => {
            recorded.push(data);
            return new ActivityLog({ _id: new mongoose.Types.ObjectId(), ...data });
        });

        mock.method(User, "findOne", async () => null);
        mock.method(User, "create", async (data) => new User({ _id: new mongoose.Types.ObjectId(), ...data }));

        const registerRes = await fetch(`${baseUrl}/api/auth/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                name: "New Engineer",
                email: "neweng@incidra.io",
                password: "StrongPassword1!"
            })
        });
        assert.equal(registerRes.status, 201);
        assert.equal(recorded[0].action, "user_registered");
        assert.equal(recorded[0].entityType, "User");

        const passwordHash = await bcrypt.hash("StrongPassword1!", 12);
        const loginUserDoc = new User({
            _id: engineerUser._id,
            name: engineerUser.name,
            email: engineerUser.email,
            passwordHash,
            role: "engineer",
            isActive: true
        });
        loginUserDoc.save = async () => loginUserDoc;

        mock.method(User, "findOne", () => ({ select: async () => loginUserDoc }));

        const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: engineerUser.email,
                password: "StrongPassword1!"
            })
        });
        assert.equal(loginRes.status, 200);
        assert.equal(recorded[1].action, "user_logged_in");

        const serviceDoc = new Service({
            _id: new mongoose.Types.ObjectId(),
            name: "Billing API",
            owner: adminUser._id,
            status: "active"
        });
        serviceDoc.populate = async () => serviceDoc;

        mock.method(Service, "findOne", async () => null);
        mock.method(Service, "create", async () => serviceDoc);

        const serviceRes = await fetch(`${baseUrl}/api/services`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({ name: "Billing API" })
        });
        assert.equal(serviceRes.status, 201);
        assert.deepEqual(
            recorded.map((item) => item.action),
            ["user_registered", "user_logged_in", "service_created"]
        );
        assert.equal(recorded[2].entityType, "Service");

        const incidentDoc = new Incident({
            _id: new mongoose.Types.ObjectId(),
            title: "Billing timeout",
            description: "Billing requests timing out",
            service: serviceDoc._id,
            severity: "medium",
            priority: "P3",
            status: "open",
            reportedBy: adminUser._id,
            assignedTo: engineerUser._id
        });
        incidentDoc.save = async () => incidentDoc;
        incidentDoc.populate = async () => incidentDoc;

        mock.method(Incident, "findById", async () => incidentDoc);

        const updateRes = await fetch(`${baseUrl}/api/incidents/${incidentDoc._id.toString()}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({
                severity: "critical",
                priority: "P1",
                status: "resolved"
            })
        });
        assert.equal(updateRes.status, 200);
        const actions = recorded.slice(3).map((item) => item.action);
        assert.equal(actions.includes("incident_resolved"), true);
        assert.equal(actions.includes("incident_severity_changed"), true);
        assert.equal(actions.includes("incident_priority_changed"), true);
    });

    it("supports filtering, date range, sorting, pagination, and search for admins", async () => {
        let capturedFilter;
        let capturedSort;
        let capturedSkip;
        let capturedLimit;

        const logDoc = new ActivityLog({
            _id: new mongoose.Types.ObjectId(),
            user: adminUser._id,
            action: "incident_resolved",
            entityType: "Incident",
            entityId: new mongoose.Types.ObjectId(),
            description: "Incident \"Gateway outage\" status changed from investigating to resolved",
            metadata: { from: "investigating", to: "resolved" }
        });

        mock.method(ActivityLog, "find", (filter) => {
            capturedFilter = filter;
            return {
                populate: () => ({
                    sort: (sortArg) => {
                        capturedSort = sortArg;
                        return {
                            skip: (skipArg) => {
                                capturedSkip = skipArg;
                                return {
                                    limit: async (limitArg) => {
                                        capturedLimit = limitArg;
                                        return [logDoc];
                                    }
                                };
                            }
                        };
                    }
                })
            };
        });
        mock.method(ActivityLog, "countDocuments", async () => 25);

        const response = await fetch(
            `${baseUrl}/api/activity-logs?page=2&limit=5&action=incident_resolved&entityType=Incident&user=${adminUser._id.toString()}&startDate=2026-01-01T00:00:00.000Z&endDate=2026-12-31T23:59:59.999Z&sortOrder=asc&search=outage`,
            {
                headers: { Authorization: `Bearer ${adminToken}` }
            }
        );

        const body = await response.json();

        assert.equal(response.status, 200);
        assert.equal(body.success, true);
        assert.equal(body.data.activityLogs.length, 1);
        assert.deepEqual(body.data.pagination, {
            page: 2,
            limit: 5,
            total: 25,
            totalPages: 5
        });
        assert.equal(capturedFilter.action, "incident_resolved");
        assert.equal(capturedFilter.entityType, "Incident");
        assert.equal(capturedFilter.user, adminUser._id.toString());
        assert.ok(capturedFilter.createdAt.$gte instanceof Date);
        assert.ok(capturedFilter.createdAt.$lte instanceof Date);
        assert.ok(capturedFilter.description instanceof RegExp);
        assert.deepEqual(capturedSort, { createdAt: 1 });
        assert.equal(capturedSkip, 5);
        assert.equal(capturedLimit, 5);
    });

    it("enforces engineer authorization boundaries on activity logs", async () => {
        const userLog = new ActivityLog({
            _id: new mongoose.Types.ObjectId(),
            user: adminUser._id,
            action: "user_logged_in",
            entityType: "User",
            entityId: adminUser._id,
            description: "Admin logged in"
        });

        const forbiddenListRes = await fetch(`${baseUrl}/api/activity-logs?entityType=User`, {
            headers: { Authorization: `Bearer ${engineerToken}` }
        });
        assert.equal(forbiddenListRes.status, 403);

        const forbiddenUserLogsRes = await fetch(`${baseUrl}/api/activity-logs/user/${adminUser._id.toString()}`, {
            headers: { Authorization: `Bearer ${engineerToken}` }
        });
        assert.equal(forbiddenUserLogsRes.status, 403);

        mock.method(ActivityLog, "findById", () => ({
            populate: async () => userLog
        }));

        const forbiddenByIdRes = await fetch(`${baseUrl}/api/activity-logs/${userLog._id.toString()}`, {
            headers: { Authorization: `Bearer ${engineerToken}` }
        });
        assert.equal(forbiddenByIdRes.status, 403);

        let capturedEngineerFilter;
        mock.method(ActivityLog, "find", (filter) => {
            capturedEngineerFilter = filter;
            return {
                populate: () => ({
                    sort: () => ({
                        skip: () => ({
                            limit: async () => []
                        })
                    })
                })
            };
        });
        mock.method(ActivityLog, "countDocuments", async () => 0);

        const engineerListRes = await fetch(`${baseUrl}/api/activity-logs`, {
            headers: { Authorization: `Bearer ${engineerToken}` }
        });
        assert.equal(engineerListRes.status, 200);
        assert.deepEqual(capturedEngineerFilter.entityType, { $in: ["Incident", "Service"] });
    });

    it("retrieves logs for specific incident, service, user, and by log ID", async () => {
        const incidentId = new mongoose.Types.ObjectId();
        const serviceId = new mongoose.Types.ObjectId();
        const logId = new mongoose.Types.ObjectId();

        const sampleLog = new ActivityLog({
            _id: logId,
            user: adminUser._id,
            action: "service_created",
            entityType: "Service",
            entityId: serviceId,
            description: "Service created"
        });

        mock.method(Incident, "findById", async () => new Incident({ _id: incidentId }));
        mock.method(Service, "findById", async () => new Service({ _id: serviceId }));
        mock.method(ActivityLog, "find", () => ({
            populate: () => ({
                sort: async () => [sampleLog]
            })
        }));
        mock.method(ActivityLog, "findById", () => ({
            populate: async () => sampleLog
        }));

        const incidentLogsRes = await fetch(`${baseUrl}/api/activity-logs/incident/${incidentId.toString()}`, {
            headers: { Authorization: `Bearer ${engineerToken}` }
        });
        assert.equal(incidentLogsRes.status, 200);

        const serviceLogsRes = await fetch(`${baseUrl}/api/activity-logs/service/${serviceId.toString()}`, {
            headers: { Authorization: `Bearer ${engineerToken}` }
        });
        assert.equal(serviceLogsRes.status, 200);

        const userLogsRes = await fetch(`${baseUrl}/api/activity-logs/user/${adminUser._id.toString()}`, {
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        assert.equal(userLogsRes.status, 200);

        const logByIdRes = await fetch(`${baseUrl}/api/activity-logs/${logId.toString()}`, {
            headers: { Authorization: `Bearer ${engineerToken}` }
        });
        assert.equal(logByIdRes.status, 200);
    });

    it("validates IDs, query params, missing records, and handles unexpected errors safely", async () => {
        const invalidIdResponses = await Promise.all([
            fetch(`${baseUrl}/api/activity-logs/bad-id`, { headers: { Authorization: `Bearer ${adminToken}` } }),
            fetch(`${baseUrl}/api/activity-logs/incident/bad-id`, { headers: { Authorization: `Bearer ${adminToken}` } }),
            fetch(`${baseUrl}/api/activity-logs/service/bad-id`, { headers: { Authorization: `Bearer ${adminToken}` } }),
            fetch(`${baseUrl}/api/activity-logs/user/bad-id`, { headers: { Authorization: `Bearer ${adminToken}` } })
        ]);

        for (const response of invalidIdResponses) {
            assert.equal(response.status, 400);
        }

        const invalidQueries = [
            "page=0",
            "limit=101",
            "action=unknown_action",
            "entityType=Unknown",
            "user=bad-id",
            "startDate=not-a-date",
            "startDate=2026-12-31&endDate=2026-01-01",
            "sortOrder=random"
        ];

        for (const query of invalidQueries) {
            const response = await fetch(`${baseUrl}/api/activity-logs?${query}`, {
                headers: { Authorization: `Bearer ${adminToken}` }
            });
            assert.equal(response.status, 400);
        }

        mock.method(ActivityLog, "findById", () => ({
            populate: async () => null
        }));
        const missingRes = await fetch(`${baseUrl}/api/activity-logs/${new mongoose.Types.ObjectId().toString()}`, {
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        assert.equal(missingRes.status, 404);

        mock.method(ActivityLog, "find", () => {
            throw new Error("Sensitive database error");
        });
        const errorRes = await fetch(`${baseUrl}/api/activity-logs`, {
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        const errorBody = await errorRes.json();
        assert.equal(errorRes.status, 500);
        assert.equal(errorBody.message, "Internal server error");
    });
});
