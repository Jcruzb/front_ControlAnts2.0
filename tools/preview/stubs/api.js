import { db } from "./data";
const key = (url) => url.replace(/^\/household\//,"").replace(/\/$/,"");
const receipt = { id: 9, key: "k", store: "Carrefour", date: "2026-11-24", total: "107.33", ok: true, source: "rules", category: null, duplicate: null, done: false, lines: [
  { index: 0, text: "LECHE SEMI SIN 1L", quantity: 6, amount: "5.64", product: 1, keep: true, match: "learned", name: "Leche" },
  { index: 1, text: "PAN DE MOLDE 820G", quantity: 1, amount: "1.15", product: 2, keep: true, match: "guess", name: "Pan" },
  { index: 2, text: "HUEVO M 12H", quantity: 1, amount: "2.84", product: 3, keep: true, match: "guess", name: "Huevos" },
  { index: 3, text: "TEQUEÑOS GOYA 420G", quantity: 1, amount: "4.85", product: null, keep: true, match: "new", name: "Tequeños goya 420g" },
  { index: 4, text: "MUG STONEWARE 390ML", quantity: 1, amount: "3.19", product: null, keep: false, match: "learned", name: "Mug stoneware 390ml" },
  { index: 5, text: "YOGUR NATURAL X8", quantity: 1, amount: "1.89", product: null, keep: true, match: "new", name: "Yogur natural", candidates: [{ id: 6, name: "Yogures" }] },
  { index: 6, text: "PAPEL COCINA 3R", quantity: 1, amount: "2.45", product: null, keep: true, match: "new", name: "Papel cocina", candidates: [{ id: 7, name: "Papel de cocina" }, { id: 4, name: "Tomate triturado" }] },
] };
const api = {
  get: async (url) => url === "/household/receipts/" ? [{ id: 9, store: "Carrefour", date: "2026-11-24", total: "107.33", lines: 32 }] : url.startsWith("/household/receipts/") ? structuredClone(receipt) : url.startsWith("/expenses") ? db.expenses : url.startsWith("/budget") ? structuredClone(db.budget) : structuredClone(db[key(url)] ?? []),
  post: async (url, body) => { const k = key(url); if (k === "command") return { reply: "En la lista:\n· Leche · 6 briks\n· Pan · 2 unidades" }; if (Array.isArray(db[k])) db[k].unshift({ id: Date.now(), watched:false, ...body }); return {}; },
  patch: async (url, body) => { const [k, id] = key(url).split("/"); const row = db[k].find(r => r.id == id); Object.assign(row, body, row.version ? {version: row.version+1} : {}); return row; },
  delete: async (url) => { const [k, id] = key(url).split("/"); db[k] = db[k].filter(r => r.id != id); return {}; },
};
export default api;
export const getApiErrorMessage = (e) => String(e?.message || e);
export const unwrapCollectionResponse = (x) => x;
