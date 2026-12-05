// Lógica pura de la revisión de tickets (sin red), para poder probarla con node --test.
export const money = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });

/** Estado editable de la revisión a partir de la propuesta del servidor. */
export function draftLines(plan) {
  return plan.lines.map((row) => ({
    ...row,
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
      name: row.name,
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
