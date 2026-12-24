import apiClient from "./apiClient.js";

export const loginRequest = async (credentials) => {
  const response = await apiClient.post("/auth/login", credentials);
  return response.data.data;
};

export const registerRequest = async (payload) => {
  const response = await apiClient.post("/auth/register", payload);
  return response.data.data;
};

export const getCurrentUserRequest = async () => {
  const response = await apiClient.get("/auth/me");
  return response.data.data.user;
};

export const logoutRequest = async () => {
  await apiClient.post("/auth/logout");
};
