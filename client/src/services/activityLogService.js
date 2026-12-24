import apiClient from "./apiClient.js";

export const listActivityLogsRequest = async (params = {}) => {
  const response = await apiClient.get("/activity-logs", { params });
  return response.data.data;
};

export const getActivityLogByIdRequest = async (id) => {
  const response = await apiClient.get(`/activity-logs/${id}`);
  return response.data.data.activityLog;
};
