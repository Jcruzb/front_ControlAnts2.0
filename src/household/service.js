import api from "../services/api";
const root = "/household/";
export const list = (kind) => api.get(root + kind + "/");
export const add = (kind, body) => api.post(root + kind + "/", body);
export const edit = (kind, id, body) =>
  api.patch(root + kind + "/" + id + "/", body);
export const unlink = () => api.delete(root + "telegram/");
export const remove = (kind, id) => api.delete(root + kind + "/" + id + "/");
