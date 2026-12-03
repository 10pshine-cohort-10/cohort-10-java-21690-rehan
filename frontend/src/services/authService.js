import api from "./api";

export const register = (data) => api.post("/auth/register", data);

export const verify = (data) => api.post("/auth/verify", data);

export const resendCode = (data) => api.post("/auth/resend-code", data);

export const login = (data) => api.post("/auth/login", data);

export const requestReset = (data) => api.post("/auth/reset-request", data);

export const verifyReset = (data) => api.post("/auth/reset-verify", data);

export const applyReset = (data) => api.post("/auth/reset-apply", data);

export const getMe = () => api.get("/users/me");
