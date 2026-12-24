import apiClient from "./apiClient.js";

export const getDashboardStatsRequest = async (params = {}) => {
  const response = await apiClient.get("/dashboard/stats", { params });
  return response.data.data;
};
