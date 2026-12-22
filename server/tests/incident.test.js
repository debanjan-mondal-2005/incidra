import { afterEach, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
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

describe("Incident Management API", () => {
    let server;
    let baseUrl;
    let adminUser;
    let engineerUser;
    let otherEngineerUser;
    let activeService;
    let adminToken;
    let engineerToken;
    let otherEngineerToken;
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
            name: "Engineer One",
            email: "eng1@incidra.io",
            passwordHash: "hash",
            role: "engineer",
            isActive: true
        });

        otherEngineerUser = new User({
            _id: new mongoose.Types.ObjectId(),
            name: "Engineer Two",
            email: "eng2@incidra.io",
            passwordHash: "hash",
            role: "engineer",
            isActive: true
        });

        activeService = new Service({
            _id: new mongoose.Types.ObjectId(),
            name: "Checkout API",
            owner: adminUser._id,
            status: "active"
        });

        adminToken = jwt.sign({ sub: adminUser._id.toString(), role: "admin" }, process.env.JWT_SECRET, { expiresIn: "1h" });
        engineerToken = jwt.sign({ sub: engineerUser._id.toString(), role: "engineer" }, process.env.JWT_SECRET, { expiresIn: "1h" });
        otherEngineerToken = jwt.sign({ sub: otherEngineerUser._id.toString(), role: "engineer" }, process.env.JWT_SECRET, { expiresIn: "1h" });

        mock.method(User, "findById", async (id) => {
            const idStr = id?.toString();
            if (idStr === adminUser._id.toString()) {
                return adminUser;
            }
            if (idStr === engineerUser._id.toString()) {
                return engineerUser;
            }
            if (idStr === otherEngineerUser._id.toString()) {
                return otherEngineerUser;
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

    it("rejects unauthenticated requests to all incident endpoints", async () => {
        const id = new mongoose.Types.ObjectId().toString();
        const responses = await Promise.all([
            fetch(`${baseUrl}/api/incidents`),
            fetch(`${baseUrl}/api/incidents/${id}`),
            fetch(`${baseUrl}/api/incidents/${id}/activity`),
            fetch(`${baseUrl}/api/incidents`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) }),
            fetch(`${baseUrl}/api/incidents/${id}/assign`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) }),
            fetch(`${baseUrl}/api/incidents/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) }),
            fetch(`${baseUrl}/api/incidents/${id}`, { method: "DELETE" })
        ]);

        for (const response of responses) {
            assert.equal(response.status, 401);
        }
    });

    it("creates an incident with reportedBy set to logged-in user and records an activity log", async () => {
        const recordedLogs = [];

        mock.method(Service, "findById", async () => activeService);
        mock.method(Incident, "create", async (data) => {
            const doc = new Incident({
                _id: new mongoose.Types.ObjectId(),
                ...data,
                createdAt: new Date(),
                updatedAt: new Date()
            });
            doc.populate = async () => doc;
            return doc;
        });
        mock.method(ActivityLog, "create", async (logData) => {
            recordedLogs.push(logData);
            return logData;
        });

        const response = await fetch(`${baseUrl}/api/incidents`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${engineerToken}`
            },
            body: JSON.stringify({
                title: "  Database connection pool exhausted  ",
                description: "  Checkout service is timing out on DB queries  ",
                service: activeService._id.toString(),
                severity: "critical",
                priority: "P1"
            })
        });

        const body = await response.json();

        assert.equal(response.status, 201);
        assert.equal(body.success, true);
        assert.equal(body.data.incident.title, "Database connection pool exhausted");
        assert.equal(body.data.incident.severity, "critical");
        assert.equal(body.data.incident.priority, "P1");
        assert.equal(body.data.incident.status, "open");
        assert.equal(body.data.incident.reportedBy, engineerUser._id.toString());
        assert.equal(recordedLogs.length, 1);
        assert.equal(recordedLogs[0].action, "incident_created");
        assert.equal(recordedLogs[0].user.toString(), engineerUser._id.toString());
    });

    it("prevents engineers from assigning incidents during creation and validates payloads", async () => {
        const forbiddenRes = await fetch(`${baseUrl}/api/incidents`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${engineerToken}`
            },
            body: JSON.stringify({
                title: "High latency",
                description: "Requests taking over 5 seconds",
                service: activeService._id.toString(),
                assignedTo: otherEngineerUser._id.toString()
            })
        });
        assert.equal(forbiddenRes.status, 403);

        const invalidPayloads = [
            { title: "Hi", description: "Valid description", service: activeService._id.toString() },
            { title: "Valid title", description: "bad", service: activeService._id.toString() },
            { title: "Valid title", description: "Valid description", service: "invalid-id" },
            { title: "Valid title", description: "Valid description", service: activeService._id.toString(), severity: "extreme" },
            { title: "Valid title", description: "Valid description", service: activeService._id.toString(), priority: "P9" }
        ];

        for (const payload of invalidPayloads) {
            const res = await fetch(`${baseUrl}/api/incidents`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${adminToken}`
                },
                body: JSON.stringify(payload)
            });
            assert.equal(res.status, 400);
        }

        mock.method(Service, "findById", async () => null);
        const missingServiceRes = await fetch(`${baseUrl}/api/incidents`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${adminToken}`
            },
            body: JSON.stringify({
                title: "Service missing",
                description: "Testing missing service reference",
                service: new mongoose.Types.ObjectId().toString()
            })
        });
        assert.equal(missingServiceRes.status, 404);
    });

    it("lists incidents with pagination, filtering, sorting, and search", async () => {
        let capturedFilter;
        let capturedSort;
        let capturedSkip;
        let capturedLimit;

        const sampleIncident = new Incident({
            _id: new mongoose.Types.ObjectId(),
            title: "Redis timeout",
            description: "Cache cluster unreachable",
            service: activeService._id,
            severity: "high",
            priority: "P2",
            status: "investigating",
            reportedBy: adminUser._id,
            assignedTo: engineerUser._id
        });

        mock.method(Incident, "find", (filter) => {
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
                                        return [sampleIncident];
                                    }
                                };
                            }
                        };
                    }
                })
            };
        });
        mock.method(Incident, "countDocuments", async () => 12);

        const response = await fetch(
            `${baseUrl}/api/incidents?page=2&limit=5&status=investigating&severity=high&priority=P2&service=${activeService._id.toString()}&sortBy=priority&sortOrder=asc&search=redis`,
            {
                headers: { Authorization: `Bearer ${engineerToken}` }
            }
        );

        const body = await response.json();

        assert.equal(response.status, 200);
        assert.equal(body.success, true);
        assert.equal(body.data.incidents.length, 1);
        assert.deepEqual(body.data.pagination, {
            page: 2,
            limit: 5,
            total: 12,
            totalPages: 3
        });
        assert.equal(capturedFilter.status, "investigating");
        assert.equal(capturedFilter.severity, "high");
        assert.equal(capturedFilter.priority, "P2");
        assert.equal(capturedFilter.service, activeService._id.toString());
        assert.ok(Array.isArray(capturedFilter.$or));
        assert.deepEqual(capturedSort, { priority: 1 });
        assert.equal(capturedSkip, 5);
        assert.equal(capturedLimit, 5);
    });

    it("retrieves incident details and activity logs and handles invalid or missing IDs", async () => {
        const invalidRes = await fetch(`${baseUrl}/api/incidents/not-valid`, {
            headers: { Authorization: `Bearer ${engineerToken}` }
        });
        assert.equal(invalidRes.status, 400);

        const incidentId = new mongoose.Types.ObjectId();
        const incidentDoc = new Incident({
            _id: incidentId,
            title: "API 502 errors",
            description: "Upstream gateway returning 502",
            service: activeService._id,
            reportedBy: adminUser._id
        });

        mock.method(Incident, "findById", () => ({
            populate: async () => incidentDoc
        }));

        const detailRes = await fetch(`${baseUrl}/api/incidents/${incidentId.toString()}`, {
            headers: { Authorization: `Bearer ${engineerToken}` }
        });
        const detailBody = await detailRes.json();
        assert.equal(detailRes.status, 200);
        assert.equal(detailBody.data.incident.title, "API 502 errors");

        mock.restoreAll();
        mock.method(User, "findById", async () => engineerUser);
        mock.method(Incident, "findById", async () => incidentDoc);
        mock.method(ActivityLog, "find", () => ({
            populate: () => ({
                sort: async () => [
                new ActivityLog({
                    _id: new mongoose.Types.ObjectId(),
                    user: adminUser._id,
                    action: "incident_created",
                    entityType: "Incident",
                    entityId: incidentId,
                    description: "Incident created"
                })
                ]
            })
        }));

        const activityRes = await fetch(`${baseUrl}/api/incidents/${incidentId.toString()}/activity`, {
            headers: { Authorization: `Bearer ${engineerToken}` }
        });
        const activityBody = await activityRes.json();
        assert.equal(activityRes.status, 200);
        assert.equal(activityBody.data.activityLogs.length, 1);
    });

    it("allows admins to assign incidents to active engineers and blocks non-admins or invalid assignees", async () => {
        const incidentId = new mongoose.Types.ObjectId();
        const incidentDoc = new Incident({
            _id: incidentId,
            title: "Queue backlog",
            description: "Worker queue growing rapidly",
            service: activeService._id,
            reportedBy: adminUser._id,
            status: "open"
        });
        incidentDoc.save = async () => incidentDoc;
        incidentDoc.populate = async () => incidentDoc;

        const recordedLogs = [];
        mock.method(Incident, "findById", async () => incidentDoc);
        mock.method(ActivityLog, "create", async (log) => {
            recordedLogs.push(log);
            return log;
        });

        const engineerAssignRes = await fetch(`${baseUrl}/api/incidents/${incidentId.toString()}/assign`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${engineerToken}`
            },
            body: JSON.stringify({ assignedTo: engineerUser._id.toString() })
        });
        assert.equal(engineerAssignRes.status, 403);

        const assignAdminAsOwnerRes = await fetch(`${baseUrl}/api/incidents/${incidentId.toString()}/assign`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${adminToken}`
            },
            body: JSON.stringify({ assignedTo: adminUser._id.toString() })
        });
        assert.equal(assignAdminAsOwnerRes.status, 400);

        const assignOkRes = await fetch(`${baseUrl}/api/incidents/${incidentId.toString()}/assign`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${adminToken}`
            },
            body: JSON.stringify({ assignedTo: engineerUser._id.toString() })
        });
        const assignOkBody = await assignOkRes.json();

        assert.equal(assignOkRes.status, 200);
        assert.equal(assignOkBody.data.incident.assignedTo, engineerUser._id.toString());
        assert.equal(recordedLogs.length, 1);
        assert.equal(recordedLogs[0].action, "incident_assigned");
    });

    it("allows assigned engineers to update and resolve incidents while blocking unauthorized users and invalid transitions", async () => {
        const incidentId = new mongoose.Types.ObjectId();
        const incidentDoc = new Incident({
            _id: incidentId,
            title: "Memory leak",
            description: "Worker memory climbing steadily",
            service: activeService._id,
            reportedBy: adminUser._id,
            assignedTo: engineerUser._id,
            status: "open"
        });
        incidentDoc.save = async () => incidentDoc;
        incidentDoc.populate = async () => incidentDoc;

        const recordedLogs = [];
        mock.method(Incident, "findById", async () => incidentDoc);
        mock.method(ActivityLog, "create", async (log) => {
            recordedLogs.push(log);
            return log;
        });

        const unassignedRes = await fetch(`${baseUrl}/api/incidents/${incidentId.toString()}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${otherEngineerToken}`
            },
            body: JSON.stringify({ status: "acknowledged" })
        });
        assert.equal(unassignedRes.status, 403);

        const invalidTransitionRes = await fetch(`${baseUrl}/api/incidents/${incidentId.toString()}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${engineerToken}`
            },
            body: JSON.stringify({ status: "closed" })
        });
        assert.equal(invalidTransitionRes.status, 400);

        const resolveRes = await fetch(`${baseUrl}/api/incidents/${incidentId.toString()}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${engineerToken}`
            },
            body: JSON.stringify({ status: "resolved" })
        });
        const resolveBody = await resolveRes.json();

        assert.equal(resolveRes.status, 200);
        assert.equal(resolveBody.data.incident.status, "resolved");
        assert.ok(resolveBody.data.incident.resolvedAt);
        assert.equal(recordedLogs.some((log) => log.action === "incident_resolved"), true);

        const reopenRes = await fetch(`${baseUrl}/api/incidents/${incidentId.toString()}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${engineerToken}`
            },
            body: JSON.stringify({ status: "investigating" })
        });
        const reopenBody = await reopenRes.json();

        assert.equal(reopenRes.status, 200);
        assert.equal(reopenBody.data.incident.status, "investigating");
        assert.equal(reopenBody.data.incident.resolvedAt, null);
    });

    it("allows only admins to delete incidents and records activity log", async () => {
        const incidentId = new mongoose.Types.ObjectId();
        let deleted = false;
        const incidentDoc = new Incident({
            _id: incidentId,
            title: "Stale alert",
            description: "False positive alert",
            service: activeService._id,
            reportedBy: adminUser._id
        });
        incidentDoc.deleteOne = async () => {
            deleted = true;
        };

        const recordedLogs = [];
        mock.method(Incident, "findById", async () => incidentDoc);
        mock.method(ActivityLog, "create", async (log) => {
            recordedLogs.push(log);
            return log;
        });

        const engineerDeleteRes = await fetch(`${baseUrl}/api/incidents/${incidentId.toString()}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${engineerToken}` }
        });
        assert.equal(engineerDeleteRes.status, 403);
        assert.equal(deleted, false);

        const adminDeleteRes = await fetch(`${baseUrl}/api/incidents/${incidentId.toString()}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        const adminDeleteBody = await adminDeleteRes.json();

        assert.equal(adminDeleteRes.status, 200);
        assert.equal(adminDeleteBody.success, true);
        assert.equal(deleted, true);
        assert.equal(recordedLogs[0].action, "incident_deleted");
    });

    it("handles unexpected errors safely without leaking internals", async () => {
        mock.method(Incident, "find", () => {
            throw new Error("Sensitive database error");
        });

        const response = await fetch(`${baseUrl}/api/incidents`, {
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        const body = await response.json();

        assert.equal(response.status, 500);
        assert.equal(body.success, false);
        assert.equal(body.message, "Internal server error");
    });
});
