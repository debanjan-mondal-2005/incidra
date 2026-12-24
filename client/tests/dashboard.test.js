import { afterEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import apiClient from "../src/services/apiClient.js";
import { getDashboardStatsRequest } from "../src/services/dashboardService.js";
import {
  formatDateTime,
  getSeverityVariant,
  getStatusVariant
} from "../src/utils/badgeVariants.js";

describe("Frontend Dashboard Service and Helpers", () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it("calls GET /dashboard/stats and returns dashboard data", async () => {
    let requestedUrl;
    let requestedConfig;

    mock.method(apiClient, "get", async (url, config) => {
      requestedUrl = url;
      requestedConfig = config;
      return {
        data: {
          success: true,
          data: {
            overview: { totalIncidents: 4, openIncidents: 2 }
          }
        }
      };
    });

    const result = await getDashboardStatsRequest({ recentLimit: 5 });

    assert.equal(requestedUrl, "/dashboard/stats");
    assert.deepEqual(requestedConfig, { params: { recentLimit: 5 } });
    assert.equal(result.overview.totalIncidents, 4);
  });

  it("maps statuses, severities, and timestamps cleanly", () => {
    assert.equal(getStatusVariant("open"), "danger");
    assert.equal(getStatusVariant("investigating"), "info");
    assert.equal(getStatusVariant("resolved"), "success");
    assert.equal(getSeverityVariant("critical"), "danger");
    assert.equal(getSeverityVariant("high"), "warning");
    assert.equal(formatDateTime(null), "—");
    assert.equal(formatDateTime("invalid-date"), "—");
    assert.notEqual(formatDateTime("2026-12-23T12:00:00.000Z"), "—");
  });
});
