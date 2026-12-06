// Lógica pura de la revisión de tickets (sin red), para poder probarla con node --test.
export const money = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });

/** Estado editable de la revisión a partir de la propuesta del servidor. */
export function draftLines(plan) {
  return plan.lines.map((row) => ({
    ...row,
    name: row.name ?? "",
    product: row.product ?? "new",
  }));
}

/** Cuerpo de la confirmación. `category` vacío guarda sin gasto. */
export function confirmBody(plan, lines, { store, date, total, category, payer, inventory = true }) {
  return {
    store: store.trim() || plan.store,
    date,
    total: String(total).replace(",", "."),
    category: category ? Number(category) : null,
    payer: payer ? Number(payer) : null,
    inventory,
    lines: lines.map((row) => ({
      index: row.index,
      keep: row.keep,
      product: row.product === "new" ? null : Number(row.product),
      name: row.name ?? "",
      quantity: Number(row.quantity) || 1,
    })),
  };
}

/** Coste aproximado de lo pendiente, con el último precio visto en un ticket. */
export function estimatedCost(products) {
  let total = 0;
  let priced = 0;
  const wanted = products.filter((p) => p.wanted > 0);
  wanted.forEach((p) => {
    if (p.last_price != null) {
      total += Math.round(Number(p.last_price) * 100) * p.wanted;
      priced += 1;
    }
  });
  return priced ? { total: total / 100, priced, missing: wanted.length - priced } : null;
}

// Texto de precios de un producto: «0,94 € en Lidl · 1,05 € en Carrefour». Con una sola
// tienda, solo esa. Cae al último precio si aún no hay historial.
export function priceText(product) {
  const stores = product.prices?.stores || [];
  if (!stores.length) {
    if (product.last_price == null) return "";
    return money.format(product.last_price) + (product.last_store ? " en " + product.last_store : "");
  }
  return stores
    .slice(0, 2)
    .map((row) => money.format(row.price) + (row.per_kilo ? "/kg" : "") + " en " + row.store)
    .join(" · ");
}

// «+12 %» o «−8 %» si el precio ha cambiado de forma apreciable; vacío si no.
export function priceChange(product) {
  const change = product.prices?.change;
  if (!change) return "";
  return (change > 0 ? "+" : "−") + Math.abs(change) + " %";
}

// ── Posible duplicado ────────────────────────────────────────────────────────
// El servidor propone en `candidates` hasta tres productos que podrían ser el mismo que una
// línea nueva. Sin ese campo (servidor antiguo) no hay aviso y todo funciona como siempre.

/** Candidatos que se ofrecen en una línea: solo si sigue siendo un producto nuevo. */
export function lineCandidates(row) {
  if (row.product !== "new" || row.asNew || !Array.isArray(row.candidates)) return [];
  const seen = new Set();
  return row.candidates
    .filter((c) => {
      // El id puede llegar como 7 o como "7": es el mismo producto.
      const id = c && c.id != null ? String(c.id) : "";
      if (!id || !String(c.name ?? "").trim() || seen.has(id)) return false;
      seen.add(id);
      return true;
    })
    .slice(0, 3);
}

// Al dejar de ser «nuevo», la línea guarda en `draft` el nombre que tenía (propuesto o
// editado) para recuperarlo si se vuelve atrás. `match: "chosen"` = elegido a mano: sin etiqueta.
const toExisting = (row, id, name) => ({
  ...row,
  product: Number(id),
  match: "chosen",
  draft: row.product === "new" ? row.name : row.draft,
  ...(name != null ? { name } : {}),
});
const toNew = (row) => ({
  ...row,
  product: "new",
  match: "new",
  linked: null,
  ...(row.draft != null ? { name: row.draft } : {}),
});

/** La línea pasa a ser el producto existente elegido entre los candidatos. */
export const linkCandidate = (row, candidate) => ({
  ...toExisting(row, candidate.id, candidate.name),
  linked: { id: Number(candidate.id), name: candidate.name },
});

/** Deshace `linkCandidate`: vuelve a ser un producto nuevo con el nombre que tenía. */
export const unlinkCandidate = (row) => (row.linked ? toNew(row) : row);

/** «No, es nuevo»: se queda como producto nuevo y el aviso no vuelve a salir. */
export const keepAsNew = (row) => ({ ...row, asNew: true });

/** Cambio en el desplegable de producto. `chosen` es el producto existente elegido, si lo hay. */
export function pickProduct(row, value, chosen) {
  if (value === "new") return toNew(row);
  return { ...toExisting(row, value, chosen?.name), linked: null };
}
