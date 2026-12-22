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

describe("Dashboard Statistics API", () => {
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
            name: "Engineer One",
            email: "eng1@incidra.io",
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

    it("rejects unauthenticated requests and unauthorized roles", async () => {
        const unauthRes = await fetch(`${baseUrl}/api/dashboard/stats`);
        assert.equal(unauthRes.status, 401);

        const viewerId = new mongoose.Types.ObjectId();
        const viewerUser = new User({
            _id: viewerId,
            name: "Viewer",
            email: "viewer@incidra.io",
            passwordHash: "hash",
            role: "engineer",
            isActive: true
        });
        viewerUser.role = "viewer";

        mock.restoreAll();
        mock.method(User, "findById", async () => viewerUser);

        const viewerToken = jwt.sign({ sub: viewerId.toString(), role: "viewer" }, process.env.JWT_SECRET);
        const forbiddenRes = await fetch(`${baseUrl}/api/dashboard/stats`, {
            headers: { Authorization: `Bearer ${viewerToken}` }
        });
        assert.equal(forbiddenRes.status, 403);
    });

    it("returns complete dashboard statistics for admin users", async () => {
        const serviceA = new Service({
            _id: new mongoose.Types.ObjectId(),
            name: "Auth API",
            owner: adminUser._id,
            status: "active"
        });
        const serviceB = new Service({
            _id: new mongoose.Types.ObjectId(),
            name: "Billing API",
            owner: adminUser._id,
            status: "maintenance"
        });

        const recentIncident = new Incident({
            _id: new mongoose.Types.ObjectId(),
            title: "Token latency",
            description: "JWT verification slow",
            service: serviceA._id,
            severity: "critical",
            priority: "P1",
            status: "open",
            reportedBy: adminUser._id,
            createdAt: new Date()
        });
        recentIncident.service = serviceA;

        const resolvedIncident = new Incident({
            _id: new mongoose.Types.ObjectId(),
            title: "Billing timeout",
            description: "Payment webhook timeout",
            service: serviceB._id,
            severity: "high",
            priority: "P2",
            status: "resolved",
            reportedBy: engineerUser._id,
            createdAt: new Date(),
            resolvedAt: new Date()
        });
        resolvedIncident.service = serviceB;

        const activityDoc = {
            _id: new mongoose.Types.ObjectId(),
            user: { _id: engineerUser._id, name: engineerUser.name },
            action: "incident_resolved",
            entityType: "Incident",
            entityId: resolvedIncident._id,
            description: "Incident resolved",
            createdAt: new Date()
        };

        mock.method(Incident, "aggregate", async () => [
            {
                summary: [
                    {
                        totalIncidents: 6,
                        openIncidents: 2,
                        acknowledgedIncidents: 1,
                        investigatingIncidents: 1,
                        resolvedIncidents: 1,
                        closedIncidents: 1,
                        criticalIncidents: 1,
                        highSeverityIncidents: 2,
                        mediumSeverityIncidents: 2,
                        lowSeverityIncidents: 1,
                        createdLast7Days: 4,
                        createdLast30Days: 6
                    }
                ],
                byStatus: [
                    { _id: "open", count: 2 },
                    { _id: "acknowledged", count: 1 },
                    { _id: "investigating", count: 1 },
                    { _id: "resolved", count: 1 },
                    { _id: "closed", count: 1 }
                ],
                bySeverity: [
                    { _id: "critical", count: 1 },
                    { _id: "high", count: 2 },
                    { _id: "medium", count: 2 },
                    { _id: "low", count: 1 }
                ],
                byPriority: [
                    { _id: "P1", count: 1 },
                    { _id: "P2", count: 2 },
                    { _id: "P3", count: 2 },
                    { _id: "P4", count: 1 }
                ],
                byService: [
                    { _id: serviceA._id, incidentCount: 4 },
                    { _id: serviceB._id, incidentCount: 2 }
                ],
                byEngineer: [
                    {
                        _id: engineerUser._id,
                        totalAssigned: 5,
                        openAssigned: 2,
                        resolvedCount: 1
                    }
                ]
            }
        ]);

        let findCallIndex = 0;
        mock.method(Incident, "find", () => {
            findCallIndex += 1;
            const docs = findCallIndex === 1 ? [recentIncident] : [resolvedIncident];
            return {
                populate: () => ({
                    sort: () => ({
                        limit: async () => docs
                    })
                })
            };
        });

        mock.method(Service, "find", async () => [serviceA, serviceB]);
        mock.method(User, "countDocuments", async () => 5);
        mock.method(User, "find", async () => [engineerUser]);
        mock.method(ActivityLog, "find", () => ({
            populate: () => ({
                sort: () => ({
                    limit: async () => [activityDoc]
                })
            })
        }));

        const response = await fetch(`${baseUrl}/api/dashboard/stats`, {
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        const body = await response.json();

        assert.equal(response.status, 200);
        assert.equal(body.success, true);

        assert.deepEqual(body.data.overview, {
            totalIncidents: 6,
            openIncidents: 2,
            acknowledgedIncidents: 1,
            investigatingIncidents: 1,
            resolvedIncidents: 1,
            closedIncidents: 1,
            totalActiveServices: 1,
            totalRegisteredUsers: 5,
            totalEngineers: 1,
            criticalIncidents: 1,
            highSeverityIncidents: 2,
            mediumSeverityIncidents: 2,
            lowSeverityIncidents: 1
        });

        assert.deepEqual(body.data.incidentAnalytics.byStatus, {
            open: 2,
            acknowledged: 1,
            investigating: 1,
            resolved: 1,
            closed: 1
        });
        assert.deepEqual(body.data.incidentAnalytics.bySeverity, {
            critical: 1,
            high: 2,
            medium: 2,
            low: 1
        });
        assert.deepEqual(body.data.incidentAnalytics.byPriority, {
            P1: 1,
            P2: 2,
            P3: 2,
            P4: 1
        });
        assert.equal(body.data.incidentAnalytics.createdLast7Days, 4);
        assert.equal(body.data.incidentAnalytics.createdLast30Days, 6);
        assert.equal(body.data.incidentAnalytics.recentlyCreatedIncidents.length, 1);
        assert.equal(body.data.incidentAnalytics.recentlyResolvedIncidents.length, 1);

        assert.equal(body.data.serviceStatistics.totalServices, 2);
        assert.equal(body.data.serviceStatistics.activeServices, 1);
        assert.equal(body.data.serviceStatistics.topServicesByIncidents[0].name, "Auth API");
        assert.equal(body.data.serviceStatistics.topServicesByIncidents[0].incidentCount, 4);

        assert.equal(body.data.engineerStatistics.totalEngineers, 1);
        assert.deepEqual(body.data.engineerStatistics.engineers[0], {
            engineerId: engineerUser._id.toString(),
            name: "Engineer One",
            totalAssigned: 5,
            openAssigned: 2,
            resolvedCount: 1
        });
        assert.equal(body.data.engineerStatistics.engineers[0].email, undefined);
        assert.equal(body.data.engineerStatistics.engineers[0].passwordHash, undefined);

        assert.equal(body.data.recentActivity.length, 1);
        assert.equal(body.data.recentActivity[0].userName, "Engineer One");
        assert.equal(body.data.recentActivity[0].action, "incident_resolved");
        assert.equal(body.data.recentActivity[0].entityType, "Incident");
        assert.equal(body.data.recentActivity[0].metadata, undefined);
    });

    it("scopes dashboard statistics and recent activity for engineer users", async () => {
        let capturedPipeline;
        let capturedActivityFilter;

        mock.method(Incident, "aggregate", async (pipeline) => {
            capturedPipeline = pipeline;
            return [{}];
        });
        mock.method(Incident, "find", () => ({
            populate: () => ({
                sort: () => ({
                    limit: async () => []
                })
            })
        }));
        mock.method(Service, "find", async () => []);
        mock.method(ActivityLog, "find", (filter) => {
            capturedActivityFilter = filter;
            return {
                populate: () => ({
                    sort: () => ({
                        limit: async () => []
                    })
                })
            };
        });

        const response = await fetch(`${baseUrl}/api/dashboard/stats`, {
            headers: { Authorization: `Bearer ${engineerToken}` }
        });
        const body = await response.json();

        assert.equal(response.status, 200);
        assert.equal(body.data.overview.totalRegisteredUsers, null);
        assert.equal(body.data.overview.totalEngineers, null);
        assert.equal(body.data.engineerStatistics.totalEngineers, null);
        assert.equal(body.data.engineerStatistics.engineers.length, 1);
        assert.equal(body.data.engineerStatistics.engineers[0].engineerId, engineerUser._id.toString());
        assert.ok(capturedPipeline[0].$match.$or);
        assert.deepEqual(capturedActivityFilter, { entityType: { $in: ["Incident", "Service"] } });
    });

    it("handles empty collections cleanly without errors", async () => {
        mock.method(Incident, "aggregate", async () => []);
        mock.method(Incident, "find", () => ({
            populate: () => ({
                sort: () => ({
                    limit: async () => []
                })
            })
        }));
        mock.method(Service, "find", async () => []);
        mock.method(User, "countDocuments", async () => 0);
        mock.method(User, "find", async () => []);
        mock.method(ActivityLog, "find", () => ({
            populate: () => ({
                sort: () => ({
                    limit: async () => []
                })
            })
        }));

        const response = await fetch(`${baseUrl}/api/dashboard/stats`, {
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        const body = await response.json();

        assert.equal(response.status, 200);
        assert.equal(body.data.overview.totalIncidents, 0);
        assert.equal(body.data.overview.totalActiveServices, 0);
        assert.deepEqual(body.data.incidentAnalytics.byPriority, {
            P1: 0,
            P2: 0,
            P3: 0,
            P4: 0
        });
        assert.deepEqual(body.data.serviceStatistics.serviceWiseIncidentCounts, []);
        assert.deepEqual(body.data.engineerStatistics.engineers, []);
        assert.deepEqual(body.data.recentActivity, []);
    });

    it("validates query parameters and handles database errors safely", async () => {
        const invalidQueryRes = await fetch(`${baseUrl}/api/dashboard/stats?recentLimit=25`, {
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        assert.equal(invalidQueryRes.status, 400);

        mock.method(Incident, "aggregate", async () => {
            throw new Error("Sensitive MongoDB URI failure");
        });

        const errorRes = await fetch(`${baseUrl}/api/dashboard/stats`, {
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        const errorBody = await errorRes.json();

        assert.equal(errorRes.status, 500);
        assert.equal(errorBody.success, false);
        assert.equal(errorBody.message, "Internal server error");
    });
});
