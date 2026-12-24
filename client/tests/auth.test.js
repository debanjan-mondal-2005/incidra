import { afterEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import apiClient from "../src/services/apiClient.js";
import {
  getCurrentUserRequest,
  loginRequest,
  logoutRequest,
  registerRequest
} from "../src/services/authService.js";
import {
  getPasswordStrength,
  validateLoginForm,
  validateRegisterForm
} from "../src/utils/authValidation.js";

describe("Frontend Auth Validation and Service", () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it("validates login form email and password", () => {
    assert.deepEqual(
      validateLoginForm({ email: "alice@incidra.io", password: "StrongPassword1!" }),
      {}
    );

    const invalid = validateLoginForm({ email: "bad-email", password: "" });
    assert.ok(invalid.email);
    assert.ok(invalid.password);
  });

  it("validates registration form name, email, password complexity, and confirmPassword", () => {
    assert.deepEqual(
      validateRegisterForm({
        name: "Alice Engineer",
        email: "alice@incidra.io",
        password: "StrongPassword1!",
        confirmPassword: "StrongPassword1!"
      }),
      {}
    );

    const invalid = validateRegisterForm({
      name: "A",
      email: "invalid",
      password: "weak",
      confirmPassword: "different"
    });
    assert.ok(invalid.name);
    assert.ok(invalid.email);
    assert.ok(invalid.password);
    assert.ok(invalid.confirmPassword);

    assert.equal(getPasswordStrength("weak").score, 0);
    assert.equal(getPasswordStrength("weak").label, "Weak");
    assert.equal(getPasswordStrength("StrongPassword1!").score, 4);
    assert.equal(getPasswordStrength("StrongPassword1!").label, "Strong");
  });

  it("calls /auth/login, /auth/register, /auth/me, and /auth/logout endpoints", async () => {
    const postCalls = [];
    const getCalls = [];

    mock.method(apiClient, "post", async (url, payload) => {
      postCalls.push({ url, payload });
      return {
        data: {
          success: true,
          data: {
            user: { _id: "1", name: "Alice", email: "alice@incidra.io", role: "engineer" },
            token: "jwt-token"
          }
        }
      };
    });

    mock.method(apiClient, "get", async (url) => {
      getCalls.push(url);
      return {
        data: {
          success: true,
          data: {
            user: { _id: "1", name: "Alice", email: "alice@incidra.io", role: "engineer" }
          }
        }
      };
    });

    const loginResult = await loginRequest({ email: "alice@incidra.io", password: "StrongPassword1!" });
    assert.equal(postCalls[0].url, "/auth/login");
    assert.equal(loginResult.token, "jwt-token");

    const registerResult = await registerRequest({
      name: "Alice",
      email: "alice@incidra.io",
      password: "StrongPassword1!"
    });
    assert.equal(postCalls[1].url, "/auth/register");
    assert.equal(registerResult.user.role, "engineer");

    const meResult = await getCurrentUserRequest();
    assert.equal(getCalls[0], "/auth/me");
    assert.equal(meResult.email, "alice@incidra.io");

    await logoutRequest();
    assert.equal(postCalls[2].url, "/auth/logout");
  });
});
