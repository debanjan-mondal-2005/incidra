
import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import User from "../src/models/User.js";

test("should normalize email and apply default values", async () => {
    const user = new User({
        name: "  Test Engineer  ",
        email: "  ENGINEER@EXAMPLE.COM  ",
        passwordHash: "test-hash"
    });

    assert.equal(user.name, "Test Engineer");
    assert.equal(user.email, "engineer@example.com");
    assert.equal(user.role, "engineer");
    assert.equal(user.isActive, true);

    await assert.doesNotReject(() => user.validate());
});

test("should reject an invalid email address", async () => {
    const user = new User({
        name: "Test Engineer",
        email: "invalid-email",
        passwordHash: "test-hash"
    });

    let error;

    try {
        await user.validate();
    } catch (validationError) {
        error = validationError;
    }

    assert.ok(error);
    assert.ok(error.errors.email);
});

test("should reject an unsupported user role", async () => {
    const user = new User({
        name: "Test Engineer",
        email: "engineer@example.com",
        passwordHash: "test-hash",
        role: "superadmin"
    });

    let error;

    try {
        await user.validate();
    } catch (validationError) {
        error = validationError;
    }

    assert.ok(error);
    assert.ok(error.errors.role);
});

test("passwordHash should be excluded from normal queries", () => {
    assert.equal(
        User.schema.path("passwordHash").options.select,
        false
    );
});

test("should have a unique email database index", () => {
    const indexes = User.schema.indexes();

    const emailIndex = indexes.find(
        ([fields, options]) =>
            fields.email === 1 && options.unique === true
    );

    assert.ok(emailIndex);
});

test("should correctly compare passwords", async () => {
    const passwordHash = await bcrypt.hash("correct-password", 4);

    const user = new User({
        name: "Test Engineer",
        email: "engineer@example.com",
        passwordHash
    });

    assert.equal(
        await user.comparePassword("correct-password"),
        true
    );

    assert.equal(
        await user.comparePassword("wrong-password"),
        false
    );
});
