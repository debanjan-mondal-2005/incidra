import apiClient from "./apiClient.js";

export const listServicesRequest = async (params = {}) => {
  const response = await apiClient.get("/services", { params });
  return response.data.data;
};

export const getServiceByIdRequest = async (id) => {
  const response = await apiClient.get(`/services/${id}`);
  return response.data.data.service;
};

export const createServiceRequest = async (payload) => {
  const response = await apiClient.post("/services", payload);
  return response.data.data.service;
};

export const updateServiceRequest = async (id, payload) => {
  const response = await apiClient.patch(`/services/${id}`, payload);
  return response.data.data.service;
};

export const deleteServiceRequest = async (id) => {
  await apiClient.delete(`/services/${id}`);
};
