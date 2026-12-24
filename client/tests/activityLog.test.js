import { afterEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import apiClient from "../src/services/apiClient.js";
import {
  getActivityLogByIdRequest,
  listActivityLogsRequest
} from "../src/services/activityLogService.js";

describe("Frontend Activity Log Service", () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it("calls activity log list and detail endpoints with query parameters", async () => {
    const calls = [];

    mock.method(apiClient, "get", async (url, config) => {
      calls.push({ url, config });
      if (url === "/activity-logs") {
        return {
          data: {
            data: { activityLogs: [], pagination: { page: 1, total: 0, totalPages: 1 } }
          }
        };
      }
      return { data: { data: { activityLog: { _id: "log-1" } } } };
    });

    await listActivityLogsRequest({
      page: 1,
      action: "incident_resolved",
      entityType: "Incident",
      sortOrder: "asc"
    });
    await getActivityLogByIdRequest("log-1");

    assert.equal(calls[0].url, "/activity-logs");
    assert.deepEqual(calls[0].config, {
      params: {
        page: 1,
        action: "incident_resolved",
        entityType: "Incident",
        sortOrder: "asc"
      }
    });
    assert.equal(calls[1].url, "/activity-logs/log-1");
  });
});
