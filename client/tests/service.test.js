import { afterEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import apiClient from "../src/services/apiClient.js";
import {
  createServiceRequest,
  deleteServiceRequest,
  getServiceByIdRequest,
  listServicesRequest,
  updateServiceRequest
} from "../src/services/serviceService.js";

describe("Frontend Service API Client", () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it("calls service list, getById, create, update, and delete endpoints", async () => {
    const calls = [];

    mock.method(apiClient, "get", async (url, config) => {
      calls.push({ method: "GET", url, config });
      if (url === "/services") {
        return { data: { data: { services: [], pagination: { page: 1, total: 0, totalPages: 1 } } } };
      }
      return { data: { data: { service: { _id: "svc-1" } } } };
    });

    mock.method(apiClient, "post", async (url, payload) => {
      calls.push({ method: "POST", url, payload });
      return { data: { data: { service: { _id: "svc-1" } } } };
    });

    mock.method(apiClient, "patch", async (url, payload) => {
      calls.push({ method: "PATCH", url, payload });
      return { data: { data: { service: { _id: "svc-1" } } } };
    });

    mock.method(apiClient, "delete", async (url) => {
      calls.push({ method: "DELETE", url });
      return { data: { success: true } };
    });

    await listServicesRequest({ page: 1, status: "active" });
    await getServiceByIdRequest("svc-1");
    await createServiceRequest({ name: "Auth API", status: "active" });
    await updateServiceRequest("svc-1", { status: "maintenance" });
    await deleteServiceRequest("svc-1");

    assert.equal(calls[0].url, "/services");
    assert.deepEqual(calls[0].config, { params: { page: 1, status: "active" } });
    assert.equal(calls[1].url, "/services/svc-1");
    assert.equal(calls[2].url, "/services");
    assert.equal(calls[3].url, "/services/svc-1");
    assert.equal(calls[4].url, "/services/svc-1");
  });
});
