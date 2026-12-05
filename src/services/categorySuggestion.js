import api from "../services/api";

// Categoría del último gasto con esa misma descripción, o null. Nunca lanza: es una ayuda.
export async function suggestCategory(description) {
  const text = String(description || "").trim();
  if (text.length < 2) return null;
  try {
    const data = await api.get("/expenses/suggest-category/", { params: { description: text } });
    return data?.category ?? null;
  } catch {
    return null;
  }
}
