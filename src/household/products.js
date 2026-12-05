export const locations = {
  pantry: "Despensa",
  fridge: "Nevera",
  freezer: "Congelador",
};

/** Días hasta la caducidad (negativo si ya pasó) o null. */
export function daysLeft(product, today = new Date()) {
  if (!product.expires_on) return null;
  const [y, m, d] = product.expires_on.split("-").map(Number);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((new Date(y, m - 1, d) - start) / 86400000);
}

export function productBadges(product) {
  const badges = [];
  const days = daysLeft(product);
  if (days !== null && product.stock > 0) {
    if (days < 0) badges.push(["bad", "Caducado"]);
    else if (days === 0) badges.push(["bad", "Caduca hoy"]);
    else if (days <= 3) badges.push(["warn", "Caduca en " + days + (days === 1 ? " día" : " días")]);
  }
  if (product.min_stock > 0 && product.stock < product.min_stock)
    badges.push(["warn", "Queda poco"]);
  return badges;
}

// Productos que toca reponer según la tendencia de compras y que aún no están en la lista.
// Los que tienen stock son una pregunta («¿Queda?»); los demás, una sugerencia de compra.
export function suggestions(products) {
  return products
    .filter((p) => p.rhythm && p.wanted === 0)
    .map((p) => ({ product: p, ask: p.stock > 0 }))
    .sort((a, b) => b.product.rhythm.since / b.product.rhythm.every - a.product.rhythm.since / a.product.rhythm.every)
    .slice(0, 8);
}

export const rhythmText = (rhythm) =>
  `Cada ${rhythm.every} días · última compra hace ${rhythm.since}`;
