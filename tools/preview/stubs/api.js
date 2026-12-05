import { db } from "./data";
const key = (url) => url.replace(/^\/household\//,"").replace(/\/$/,"");
const api = {
  get: async (url) => url.startsWith("/expenses") ? db.expenses : structuredClone(db[key(url)] ?? []),
  post: async (url, body) => { const k = key(url); if (k === "command") return { reply: "En la lista:\n· Leche · 6 briks\n· Pan · 2 unidades" }; if (Array.isArray(db[k])) db[k].unshift({ id: Date.now(), watched:false, ...body }); return {}; },
  patch: async (url, body) => { const [k, id] = key(url).split("/"); const row = db[k].find(r => r.id == id); Object.assign(row, body, row.version ? {version: row.version+1} : {}); return row; },
  delete: async (url) => { const [k, id] = key(url).split("/"); db[k] = db[k].filter(r => r.id != id); return {}; },
};
export default api;
export const getApiErrorMessage = (e) => String(e?.message || e);
export const unwrapCollectionResponse = (x) => x;
