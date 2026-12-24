import { afterEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import apiClient from "../src/services/apiClient.js";
import {
  assignIncidentRequest,
  createIncidentRequest,
  deleteIncidentRequest,
  getIncidentActivityRequest,
  listIncidentsRequest,
  updateIncidentRequest
} from "../src/services/incidentService.js";

describe("Frontend Incident Service", () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it("calls incident list, detail activity, create, assign, update, and delete endpoints", async () => {
    const calls = [];

    mock.method(apiClient, "get", async (url, config) => {
      calls.push({ method: "GET", url, config });
      if (url === "/incidents") {
        return { data: { data: { incidents: [], pagination: { page: 1, total: 0, totalPages: 1 } } } };
      }
      return { data: { data: { activityLogs: [] } } };
    });

    mock.method(apiClient, "post", async (url, payload) => {
      calls.push({ method: "POST", url, payload });
      return { data: { data: { incident: { _id: "inc-1" } } } };
    });

    mock.method(apiClient, "patch", async (url, payload) => {
      calls.push({ method: "PATCH", url, payload });
      return { data: { data: { incident: { _id: "inc-1" } } } };
    });

    mock.method(apiClient, "delete", async (url) => {
      calls.push({ method: "DELETE", url });
      return { data: { success: true } };
    });

    await listIncidentsRequest({ page: 2, status: "open" });
    await getIncidentActivityRequest("inc-1");
    await createIncidentRequest({ title: "Timeout", description: "DB timeout", service: "svc-1" });
    await assignIncidentRequest("inc-1", "eng-1");
    await updateIncidentRequest("inc-1", { status: "resolved" });
    await deleteIncidentRequest("inc-1");

    assert.equal(calls[0].url, "/incidents");
    assert.deepEqual(calls[0].config, { params: { page: 2, status: "open" } });
    assert.equal(calls[1].url, "/incidents/inc-1/activity");
    assert.equal(calls[2].url, "/incidents");
    assert.equal(calls[3].url, "/incidents/inc-1/assign");
    assert.deepEqual(calls[3].payload, { assignedTo: "eng-1" });
    assert.equal(calls[4].url, "/incidents/inc-1");
    assert.equal(calls[5].url, "/incidents/inc-1");
  });
});
