import api from "./api";

export const changeUsername = (data) => api.put("/users/me/username", data);

export const changePassword = (data) => api.put("/users/me/password", data);
