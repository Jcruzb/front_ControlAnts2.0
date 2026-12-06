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

// Secciones del súper en el orden en que se recorre la tienda. El servidor rellena `aisle`
// con una de ellas; la familia puede seguir escribiendo un pasillo propio.
export const storeSections = [
  "Fruta y verdura",
  "Panadería",
  "Carne y pescado",
  "Charcutería y quesos",
  "Lácteos y huevos",
  "Despensa",
  "Bebidas",
  "Congelados",
  "Limpieza",
  "Higiene",
  "Bebé",
  "Mascotas",
  "Otros",
];
export const otherSection = "Otros";

// «  lacteos  Y huevos » y «Lácteos y huevos» son la misma sección.
const fold = (text) =>
  String(text ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
const tidy = (text) => String(text ?? "").trim().replace(/\s+/g, " ");
const standard = new Map(storeSections.map((name, index) => [fold(name), index]));
const byName = (a, b) => a.localeCompare(b, "es", { sensitivity: "base" });

// Pasillos escritos a mano antes de existir las secciones: al agrupar caen en la suya.
// El dato del producto no se toca.
const aliases = new Map(
  Object.entries({
    "Fruta y verdura": ["fruta", "frutas", "verdura", "verduras", "fruteria", "frutas y verduras"],
    "Panadería": ["pan"],
    "Carne y pescado": ["carne", "carnes", "pescado", "pescados", "carniceria", "pescaderia"],
    "Charcutería y quesos": ["charcuteria", "queso", "quesos", "embutido", "embutidos"],
    "Lácteos y huevos": ["lacteos", "lacteo", "huevos"],
    Bebidas: ["bebida"],
    Congelados: ["congelado"],
    Limpieza: ["limpieza del hogar"],
    Higiene: ["higiene personal", "aseo"],
    "Bebé": ["bebes"],
    Mascotas: ["mascota"],
  }).flatMap(([section, names]) => names.map((name) => [name, section])),
);

/** Nombre de la sección estándar que corresponde a un pasillo, o null si es propio o vacío. */
export function standardSection(aisle) {
  const index = standard.get(fold(aisle));
  return index === undefined ? null : storeSections[index];
}

/** Título del grupo de un producto en la lista: sección estándar, sección propia u «Otros». */
export const sectionOf = (aisle) =>
  standardSection(aisle) || aliases.get(fold(aisle)) || tidy(aisle) || otherSection;

// Primero las secciones en orden de recorrido, luego los pasillos propios por orden
// alfabético y, al final, «Otros» (donde caen también los productos sin sección).
function sectionRank(title) {
  if (title === otherSection) return 2000;
  const index = standard.get(fold(title));
  return index === undefined ? 1000 : index;
}
export const compareSections = (a, b) => sectionRank(a) - sectionRank(b) || byName(a, b);

/** Agrupa productos por sección para recorrer el súper: `[[título, productos], …]`. */
export function groupBySection(products) {
  const groups = new Map();
  products.forEach((product) => {
    const title = sectionOf(product.aisle);
    const key = fold(title);
    if (!groups.has(key)) groups.set(key, [title, []]);
    groups.get(key)[1].push(product);
  });
  return [...groups.values()]
    .sort((a, b) => compareSections(a[0], b[0]))
    .map(([title, rows]) => [title, rows.sort((a, b) => byName(a.name, b.name))]);
}

/** Secciones propias de la familia (las que no son estándar), sin repetir y en orden alfabético. */
export function ownAisles(aisles) {
  const seen = new Map();
  aisles.forEach((aisle) => {
    const name = tidy(aisle);
    if (name && !standardSection(name) && !seen.has(fold(name))) seen.set(fold(name), name);
  });
  return [...seen.values()].sort(byName);
}

/** Opción del desplegable que corresponde a la sección guardada de un producto ("" = sin sección). */
export function aisleChoice(aisle, own = ownAisles([aisle])) {
  const known = standardSection(aisle);
  if (known) return known === otherSection ? "" : known;
  return own.find((name) => fold(name) === fold(aisle)) || "";
}
