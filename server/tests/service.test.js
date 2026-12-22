import { afterEach, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import app from "../src/app.js";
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

describe("Service Management API", () => {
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

        adminToken = jwt.sign(
            { sub: adminUser._id.toString(), role: "admin" },
            process.env.JWT_SECRET,
            { expiresIn: "1h" }
        );

        engineerToken = jwt.sign(
            { sub: engineerUser._id.toString(), role: "engineer" },
            process.env.JWT_SECRET,
            { expiresIn: "1h" }
        );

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
        if (mongoose.models.Incident) {
            mongoose.deleteModel("Incident");
        }
        if (originalJwtSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = originalJwtSecret;
        }
        await stopTestServer(server);
    });

    it("rejects unauthenticated access to all service endpoints", async () => {
        const serviceId = new mongoose.Types.ObjectId().toString();
        const requests = [
            fetch(`${baseUrl}/api/services`),
            fetch(`${baseUrl}/api/services/${serviceId}`),
            fetch(`${baseUrl}/api/services`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Auth API" }) }),
            fetch(`${baseUrl}/api/services/${serviceId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "degraded" }) }),
            fetch(`${baseUrl}/api/services/${serviceId}`, { method: "DELETE" })
        ];

        const responses = await Promise.all(requests);
        for (const response of responses) {
            assert.equal(response.status, 401);
        }
    });

    it("allows admin to create a service and defaults owner and status", async () => {
        mock.method(Service, "findOne", async () => null);
        mock.method(Service, "create", async (data) => {
            const doc = new Service({
                _id: new mongoose.Types.ObjectId(),
                ...data,
                createdAt: new Date(),
                updatedAt: new Date()
            });
            doc.populate = async () => doc;
            return doc;
        });

        const response = await fetch(`${baseUrl}/api/services`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${adminToken}`
            },
            body: JSON.stringify({
                name: "  Payment Gateway  ",
                description: "  Processes checkout transactions  "
            })
        });

        const body = await response.json();

        assert.equal(response.status, 201);
        assert.equal(body.success, true);
        assert.equal(body.data.service.name, "Payment Gateway");
        assert.equal(body.data.service.description, "Processes checkout transactions");
        assert.equal(body.data.service.status, "active");
        assert.equal(body.data.service.owner, adminUser._id.toString());
        assert.ok(body.data.service.createdAt);
        assert.ok(body.data.service.updatedAt);
    });

    it("forbids engineers from creating, updating, or deleting services", async () => {
        const serviceId = new mongoose.Types.ObjectId().toString();

        const createRes = await fetch(`${baseUrl}/api/services`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${engineerToken}`
            },
            body: JSON.stringify({ name: "Billing API" })
        });
        assert.equal(createRes.status, 403);

        const updateRes = await fetch(`${baseUrl}/api/services/${serviceId}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${engineerToken}`
            },
            body: JSON.stringify({ status: "maintenance" })
        });
        assert.equal(updateRes.status, 403);

        const deleteRes = await fetch(`${baseUrl}/api/services/${serviceId}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${engineerToken}` }
        });
        assert.equal(deleteRes.status, 403);
    });

    it("validates create payloads and prevents duplicate service names", async () => {
        const invalidPayloads = [
            { name: "A" },
            { name: "Valid Service", status: "unknown" },
            { name: "Valid Service", owner: "not-an-object-id" }
        ];

        for (const payload of invalidPayloads) {
            const response = await fetch(`${baseUrl}/api/services`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${adminToken}`
                },
                body: JSON.stringify(payload)
            });
            assert.equal(response.status, 400);
        }

        mock.method(Service, "findOne", async () => new Service({
            _id: new mongoose.Types.ObjectId(),
            name: "Auth Service",
            owner: adminUser._id
        }));

        const duplicateResponse = await fetch(`${baseUrl}/api/services`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${adminToken}`
            },
            body: JSON.stringify({ name: "auth service" })
        });

        const duplicateBody = await duplicateResponse.json();
        assert.equal(duplicateResponse.status, 409);
        assert.equal(duplicateBody.success, false);
    });

    it("allows both engineers and admins to list services with pagination, filtering, and search", async () => {
        let capturedFilter;
        let capturedSkip;
        let capturedLimit;

        const sampleService = new Service({
            _id: new mongoose.Types.ObjectId(),
            name: "Notification API",
            description: "Sends incident alerts",
            owner: engineerUser._id,
            status: "degraded",
            createdAt: new Date(),
            updatedAt: new Date()
        });

        mock.method(Service, "find", (filter) => {
            capturedFilter = filter;
            return {
                populate: () => ({
                    sort: () => ({
                        skip: (skipValue) => {
                            capturedSkip = skipValue;
                            return {
                                limit: async (limitValue) => {
                                    capturedLimit = limitValue;
                                    return [sampleService];
                                }
                            };
                        }
                    })
                })
            };
        });

        mock.method(Service, "countDocuments", async () => 15);

        const response = await fetch(
            `${baseUrl}/api/services?page=2&limit=5&status=degraded&owner=${engineerUser._id.toString()}&search=alert`,
            {
                headers: { Authorization: `Bearer ${engineerToken}` }
            }
        );

        const body = await response.json();

        assert.equal(response.status, 200);
        assert.equal(body.success, true);
        assert.equal(body.data.services.length, 1);
        assert.equal(body.data.services[0].name, "Notification API");
        assert.deepEqual(body.data.pagination, {
            page: 2,
            limit: 5,
            total: 15,
            totalPages: 3
        });
        assert.equal(capturedFilter.status, "degraded");
        assert.equal(capturedFilter.owner, engineerUser._id.toString());
        assert.ok(Array.isArray(capturedFilter.$or));
        assert.equal(capturedSkip, 5);
        assert.equal(capturedLimit, 5);
    });

    it("rejects invalid list query parameters", async () => {
        const invalidQueries = [
            "page=0",
            "limit=101",
            "status=invalid",
            "owner=bad-id"
        ];

        for (const query of invalidQueries) {
            const response = await fetch(`${baseUrl}/api/services?${query}`, {
                headers: { Authorization: `Bearer ${engineerToken}` }
            });
            assert.equal(response.status, 400);
        }
    });

    it("retrieves a single service by ID and handles invalid or missing IDs", async () => {
        const invalidIdRes = await fetch(`${baseUrl}/api/services/invalid-id`, {
            headers: { Authorization: `Bearer ${engineerToken}` }
        });
        assert.equal(invalidIdRes.status, 400);

        mock.method(Service, "findById", () => ({
            populate: async () => null
        }));

        const missingId = new mongoose.Types.ObjectId().toString();
        const notFoundRes = await fetch(`${baseUrl}/api/services/${missingId}`, {
            headers: { Authorization: `Bearer ${engineerToken}` }
        });
        assert.equal(notFoundRes.status, 404);

        const foundService = new Service({
            _id: new mongoose.Types.ObjectId(missingId),
            name: "Search Indexer",
            owner: adminUser._id,
            status: "active"
        });

        mock.restoreAll();
        mock.method(User, "findById", async () => engineerUser);
        mock.method(Service, "findById", () => ({
            populate: async () => foundService
        }));

        const okRes = await fetch(`${baseUrl}/api/services/${missingId}`, {
            headers: { Authorization: `Bearer ${engineerToken}` }
        });
        const okBody = await okRes.json();

        assert.equal(okRes.status, 200);
        assert.equal(okBody.data.service.name, "Search Indexer");
    });

    it("updates a service and rejects empty updates or duplicate names", async () => {
        const serviceId = new mongoose.Types.ObjectId();
        const existingService = new Service({
            _id: serviceId,
            name: "Core API",
            description: "Main backend",
            owner: adminUser._id,
            status: "active"
        });
        existingService.save = async () => existingService;
        existingService.populate = async () => existingService;

        mock.method(Service, "findById", async () => existingService);
        mock.method(Service, "findOne", async () => null);

        const emptyUpdateRes = await fetch(`${baseUrl}/api/services/${serviceId.toString()}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${adminToken}`
            },
            body: JSON.stringify({})
        });
        assert.equal(emptyUpdateRes.status, 400);

        const updateRes = await fetch(`${baseUrl}/api/services/${serviceId.toString()}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${adminToken}`
            },
            body: JSON.stringify({
                name: "Core Gateway",
                status: "maintenance",
                owner: engineerUser._id.toString()
            })
        });
        const updateBody = await updateRes.json();

        assert.equal(updateRes.status, 200);
        assert.equal(updateBody.data.service.name, "Core Gateway");
        assert.equal(updateBody.data.service.status, "maintenance");
        assert.equal(updateBody.data.service.owner, engineerUser._id.toString());

        mock.restoreAll();
        mock.method(User, "findById", async () => adminUser);
        mock.method(Service, "findById", async () => existingService);
        mock.method(Service, "findOne", async () => new Service({
            _id: new mongoose.Types.ObjectId(),
            name: "Existing Service",
            owner: adminUser._id
        }));

        const conflictRes = await fetch(`${baseUrl}/api/services/${serviceId.toString()}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${adminToken}`
            },
            body: JSON.stringify({ name: "Existing Service" })
        });
        assert.equal(conflictRes.status, 409);
    });

    it("deletes a service with no incidents and blocks deletion when incidents exist", async () => {
        const serviceId = new mongoose.Types.ObjectId();
        let deleted = false;
        const serviceDoc = new Service({
            _id: serviceId,
            name: "Webhook Processor",
            owner: adminUser._id
        });
        serviceDoc.deleteOne = async () => {
            deleted = true;
        };

        mock.method(Service, "findById", async () => serviceDoc);

        const incidentSchema = new mongoose.Schema({
            service: { type: mongoose.Schema.Types.ObjectId, ref: "Service" }
        });
        const IncidentModel = mongoose.model("Incident", incidentSchema);
        mock.method(IncidentModel, "exists", async () => ({ _id: new mongoose.Types.ObjectId() }));

        const blockedRes = await fetch(`${baseUrl}/api/services/${serviceId.toString()}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        const blockedBody = await blockedRes.json();

        assert.equal(blockedRes.status, 409);
        assert.equal(blockedBody.success, false);
        assert.equal(deleted, false);

        mock.restoreAll();
        mock.method(User, "findById", async () => adminUser);
        mock.method(Service, "findById", async () => serviceDoc);
        mock.method(IncidentModel, "exists", async () => null);

        const deleteRes = await fetch(`${baseUrl}/api/services/${serviceId.toString()}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        const deleteBody = await deleteRes.json();

        assert.equal(deleteRes.status, 200);
        assert.equal(deleteBody.success, true);
        assert.equal(deleted, true);
    });

    it("handles unexpected errors safely without leaking internals", async () => {
        mock.method(Service, "find", () => {
            throw new Error("Unexpected database failure");
        });

        const response = await fetch(`${baseUrl}/api/services`, {
            headers: { Authorization: `Bearer ${adminToken}` }
        });
        const body = await response.json();

        assert.equal(response.status, 500);
        assert.equal(body.success, false);
        assert.equal(body.message, "Internal server error");
    });
});
