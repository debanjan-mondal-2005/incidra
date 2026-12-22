import { afterEach, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import express from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import app from "../src/app.js";
import ActivityLog from "../src/models/ActivityLog.js";
import User from "../src/models/User.js";
import { authenticate, authorizeRoles } from "../src/middleware/authMiddleware.js";
import { errorHandler } from "../src/middleware/errorMiddleware.js";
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

describe("Authentication API", () => {
    let server;
    let baseUrl;
    const originalJwtSecret = process.env.JWT_SECRET;
    const originalJwtExpiresIn = process.env.JWT_EXPIRES_IN;

    beforeEach(async () => {
        process.env.JWT_SECRET = "test-jwt-secret-key-for-incidra";
        process.env.JWT_EXPIRES_IN = "1h";
        clearRevokedTokens();
        mock.method(ActivityLog, "create", async (data) => data);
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
        if (originalJwtExpiresIn === undefined) {
            delete process.env.JWT_EXPIRES_IN;
        } else {
            process.env.JWT_EXPIRES_IN = originalJwtExpiresIn;
        }
        await stopTestServer(server);
    });

    it("registers a new engineer with 12-round bcrypt hash and returns a JWT", async () => {
        let capturedCreateInput;

        mock.method(User, "findOne", async () => null);
        mock.method(User, "create", async (data) => {
            capturedCreateInput = data;
            return new User({
                _id: new mongoose.Types.ObjectId(),
                ...data
            });
        });

        const response = await fetch(`${baseUrl}/api/auth/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                name: "  Alice Engineer  ",
                email: "  ALICE@INCIDRA.IO  ",
                password: "StrongPassword1!"
            })
        });

        const body = await response.json();

        assert.equal(response.status, 201);
        assert.equal(body.success, true);
        assert.equal(body.data.user.name, "Alice Engineer");
        assert.equal(body.data.user.email, "alice@incidra.io");
        assert.equal(body.data.user.role, "engineer");
        assert.equal(body.data.user.passwordHash, undefined);
        assert.ok(body.data.token);
        assert.equal(bcrypt.getRounds(capturedCreateInput.passwordHash), 12);

        const decoded = jwt.verify(body.data.token, process.env.JWT_SECRET);
        assert.equal(decoded.sub, body.data.user._id);
        assert.equal(decoded.role, "engineer");
    });

    it("rejects public registration attempting to assign admin role", async () => {
        const response = await fetch(`${baseUrl}/api/auth/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                name: "Malicious User",
                email: "malicious@incidra.io",
                password: "StrongPassword1!",
                role: "admin"
            })
        });

        const body = await response.json();

        assert.equal(response.status, 403);
        assert.equal(body.success, false);
    });

    it("rejects registration with weak password or invalid email or short name", async () => {
        const invalidPayloads = [
            { name: "A", email: "valid@incidra.io", password: "StrongPassword1!" },
            { name: "Valid Name", email: "not-an-email", password: "StrongPassword1!" },
            { name: "Valid Name", email: "valid@incidra.io", password: "weak" },
            { name: "Valid Name", email: "valid@incidra.io", password: "alllowercase1!" },
            { name: "Valid Name", email: "valid@incidra.io", password: "NoSpecialChar1" }
        ];

        for (const payload of invalidPayloads) {
            const response = await fetch(`${baseUrl}/api/auth/register`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            const body = await response.json();
            assert.equal(response.status, 400);
            assert.equal(body.success, false);
        }
    });

    it("returns 409 when registering with a duplicate email", async () => {
        mock.method(User, "findOne", async () => new User({
            _id: new mongoose.Types.ObjectId(),
            name: "Existing User",
            email: "existing@incidra.io",
            passwordHash: "hashed"
        }));

        const response = await fetch(`${baseUrl}/api/auth/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                name: "Duplicate User",
                email: "existing@incidra.io",
                password: "StrongPassword1!"
            })
        });

        const body = await response.json();

        assert.equal(response.status, 409);
        assert.equal(body.success, false);
    });

    it("logs in an active user with valid credentials and updates lastLoginAt", async () => {
        const passwordHash = await bcrypt.hash("StrongPassword1!", 12);
        const userDoc = new User({
            _id: new mongoose.Types.ObjectId(),
            name: "Bob Engineer",
            email: "bob@incidra.io",
            passwordHash,
            role: "engineer",
            isActive: true
        });
        let saved = false;
        userDoc.save = async () => {
            saved = true;
            return userDoc;
        };

        mock.method(User, "findOne", () => ({
            select: async () => userDoc
        }));

        const response = await fetch(`${baseUrl}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: "  BOB@INCIDRA.IO ",
                password: "StrongPassword1!"
            })
        });

        const body = await response.json();

        assert.equal(response.status, 200);
        assert.equal(body.success, true);
        assert.equal(body.data.user.email, "bob@incidra.io");
        assert.equal(body.data.user.passwordHash, undefined);
        assert.ok(body.data.token);
        assert.equal(saved, true);
        assert.ok(userDoc.lastLoginAt instanceof Date);
    });

    it("rejects login with incorrect password or unknown email", async () => {
        const passwordHash = await bcrypt.hash("StrongPassword1!", 12);
        const userDoc = new User({
            _id: new mongoose.Types.ObjectId(),
            name: "Bob Engineer",
            email: "bob@incidra.io",
            passwordHash,
            isActive: true
        });

        mock.method(User, "findOne", () => ({
            select: async () => userDoc
        }));

        const wrongPasswordResponse = await fetch(`${baseUrl}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: "bob@incidra.io",
                password: "WrongPassword1!"
            })
        });

        assert.equal(wrongPasswordResponse.status, 401);

        mock.restoreAll();
        mock.method(User, "findOne", () => ({
            select: async () => null
        }));

        const unknownEmailResponse = await fetch(`${baseUrl}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: "missing@incidra.io",
                password: "StrongPassword1!"
            })
        });

        assert.equal(unknownEmailResponse.status, 401);
    });

    it("rejects login for an inactive user account", async () => {
        const passwordHash = await bcrypt.hash("StrongPassword1!", 12);
        const inactiveUser = new User({
            _id: new mongoose.Types.ObjectId(),
            name: "Inactive User",
            email: "inactive@incidra.io",
            passwordHash,
            isActive: false
        });

        mock.method(User, "findOne", () => ({
            select: async () => inactiveUser
        }));

        const response = await fetch(`${baseUrl}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: "inactive@incidra.io",
                password: "StrongPassword1!"
            })
        });

        const body = await response.json();

        assert.equal(response.status, 403);
        assert.equal(body.success, false);
    });

    it("protects private routes and rejects missing, invalid, or expired tokens", async () => {
        const noAuthResponse = await fetch(`${baseUrl}/api/auth/me`);
        assert.equal(noAuthResponse.status, 401);

        const badTokenResponse = await fetch(`${baseUrl}/api/auth/me`, {
            headers: { Authorization: "Bearer invalid.token.value" }
        });
        assert.equal(badTokenResponse.status, 401);

        const expiredToken = jwt.sign(
            { sub: new mongoose.Types.ObjectId().toString(), role: "engineer" },
            process.env.JWT_SECRET,
            { expiresIn: -10 }
        );

        const expiredResponse = await fetch(`${baseUrl}/api/auth/me`, {
            headers: { Authorization: `Bearer ${expiredToken}` }
        });
        assert.equal(expiredResponse.status, 401);
    });

    it("returns current user profile for authenticated active user and revokes token on logout", async () => {
        const userId = new mongoose.Types.ObjectId();
        const activeUser = new User({
            _id: userId,
            name: "Active Engineer",
            email: "active@incidra.io",
            passwordHash: "hash",
            role: "engineer",
            isActive: true
        });

        mock.method(User, "findById", async () => activeUser);

        const token = jwt.sign(
            { sub: userId.toString(), role: "engineer" },
            process.env.JWT_SECRET,
            { expiresIn: "1h" }
        );

        const profileResponse = await fetch(`${baseUrl}/api/auth/me`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        const profileBody = await profileResponse.json();

        assert.equal(profileResponse.status, 200);
        assert.equal(profileBody.data.user.email, "active@incidra.io");
        assert.equal(profileBody.data.user.passwordHash, undefined);

        const logoutResponse = await fetch(`${baseUrl}/api/auth/logout`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` }
        });
        const logoutBody = await logoutResponse.json();

        assert.equal(logoutResponse.status, 200);
        assert.equal(logoutBody.success, true);

        const afterLogoutResponse = await fetch(`${baseUrl}/api/auth/me`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        assert.equal(afterLogoutResponse.status, 401);
    });

    it("enforces role-based authorization for admin and engineer", async () => {
        const roleApp = express();
        roleApp.get("/admin-only", authenticate, authorizeRoles("admin"), (req, res) => {
            res.status(200).json({ success: true, role: req.user.role });
        });
        roleApp.get("/team", authenticate, authorizeRoles("admin", "engineer"), (req, res) => {
            res.status(200).json({ success: true, role: req.user.role });
        });
        roleApp.use(errorHandler);

        const roleServer = await startTestServer(roleApp);

        try {
            const engineerId = new mongoose.Types.ObjectId();
            const adminId = new mongoose.Types.ObjectId();

            const engineerUser = new User({
                _id: engineerId,
                name: "Engineer",
                email: "eng@incidra.io",
                passwordHash: "hash",
                role: "engineer",
                isActive: true
            });

            const adminUser = new User({
                _id: adminId,
                name: "Admin",
                email: "admin@incidra.io",
                passwordHash: "hash",
                role: "admin",
                isActive: true
            });

            mock.method(User, "findById", async (id) => {
                if (id === engineerId.toString()) {
                    return engineerUser;
                }
                if (id === adminId.toString()) {
                    return adminUser;
                }
                return null;
            });

            const engineerToken = jwt.sign({ sub: engineerId.toString(), role: "engineer" }, process.env.JWT_SECRET);
            const adminToken = jwt.sign({ sub: adminId.toString(), role: "admin" }, process.env.JWT_SECRET);

            const engAdminRes = await fetch(`${roleServer.baseUrl}/admin-only`, {
                headers: { Authorization: `Bearer ${engineerToken}` }
            });
            assert.equal(engAdminRes.status, 403);

            const engTeamRes = await fetch(`${roleServer.baseUrl}/team`, {
                headers: { Authorization: `Bearer ${engineerToken}` }
            });
            assert.equal(engTeamRes.status, 200);

            const adminRes = await fetch(`${roleServer.baseUrl}/admin-only`, {
                headers: { Authorization: `Bearer ${adminToken}` }
            });
            assert.equal(adminRes.status, 200);
        } finally {
            await stopTestServer(roleServer.server);
        }
    });

    it("includes security headers and handles unknown routes and unexpected errors safely", async () => {
        const healthResponse = await fetch(`${baseUrl}/api/health`);
        assert.equal(healthResponse.status, 200);
        assert.equal(healthResponse.headers.get("x-content-type-options"), "nosniff");

        const notFoundResponse = await fetch(`${baseUrl}/api/unknown-endpoint`);
        const notFoundBody = await notFoundResponse.json();
        assert.equal(notFoundResponse.status, 404);
        assert.equal(notFoundBody.success, false);

        mock.method(User, "findOne", async () => {
            throw new Error("Sensitive database connection string leak");
        });

        const errorResponse = await fetch(`${baseUrl}/api/auth/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                name: "Test User",
                email: "test@incidra.io",
                password: "StrongPassword1!"
            })
        });
        const errorBody = await errorResponse.json();
        assert.equal(errorResponse.status, 500);
        assert.equal(errorBody.message, "Internal server error");
    });

    it("rate-limits excessive login attempts", async () => {
        mock.method(User, "findOne", () => ({
            select: async () => null
        }));

        let lastResponse;
        for (let attempt = 0; attempt < 11; attempt += 1) {
            lastResponse = await fetch(`${baseUrl}/api/auth/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: "ratelimit@incidra.io",
                    password: "StrongPassword1!"
                })
            });
        }

        const body = await lastResponse.json();
        assert.equal(lastResponse.status, 429);
        assert.equal(body.success, false);
    });
});
