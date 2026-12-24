import apiClient from "./apiClient.js";

export const listIncidentsRequest = async (params = {}) => {
  const response = await apiClient.get("/incidents", { params });
  return response.data.data;
};

export const getIncidentByIdRequest = async (id) => {
  const response = await apiClient.get(`/incidents/${id}`);
  return response.data.data.incident;
};

export const getIncidentActivityRequest = async (id) => {
  const response = await apiClient.get(`/incidents/${id}/activity`);
  return response.data.data.activityLogs;
};

export const createIncidentRequest = async (payload) => {
  const response = await apiClient.post("/incidents", payload);
  return response.data.data.incident;
};

export const assignIncidentRequest = async (id, assignedTo) => {
  const response = await apiClient.patch(`/incidents/${id}/assign`, { assignedTo });
  return response.data.data.incident;
};

export const updateIncidentRequest = async (id, payload) => {
  const response = await apiClient.patch(`/incidents/${id}`, payload);
  return response.data.data.incident;
};

export const deleteIncidentRequest = async (id) => {
  await apiClient.delete(`/incidents/${id}`);
};
