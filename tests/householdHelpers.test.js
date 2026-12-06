import test from "node:test";
import assert from "node:assert/strict";
import { agendaGroup } from "../src/household/taskDates.js";
import { daysLeft, productBadges } from "../src/household/products.js";

const now = new Date(2026, 11, 5, 15, 45);
const at = (day, hour) => new Date(2026, 11, day, hour).toISOString();

test("agendaGroup ordena las tareas como una agenda", () => {
  assert.equal(agendaGroup({ remind_at: null }, now), "Sin fecha");
  assert.equal(agendaGroup({ remind_at: at(4, 9) }, now), "Atrasadas");
  assert.equal(agendaGroup({ remind_at: at(5, 9) }, now), "Hoy");
  assert.equal(agendaGroup({ remind_at: at(5, 21) }, now), "Hoy");
  assert.equal(agendaGroup({ remind_at: at(6, 9) }, now), "Mañana");
  assert.equal(agendaGroup({ remind_at: at(10, 9) }, now), "Esta semana");
  assert.equal(agendaGroup({ remind_at: at(25, 9) }, now), "Más adelante");
});

test("productBadges avisa de caducidad y de poco stock", () => {
  const today = new Date();
  const iso = (offset) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
  };
  assert.equal(daysLeft({ expires_on: iso(2) }), 2);
  assert.deepEqual(productBadges({ stock: 1, min_stock: 0, expires_on: iso(-1) }), [["bad", "Caducado"]]);
  assert.deepEqual(productBadges({ stock: 1, min_stock: 2, expires_on: iso(1) }), [
    ["warn", "Caduca en 1 día"],
    ["warn", "Queda poco"],
  ]);
  assert.deepEqual(productBadges({ stock: 0, min_stock: 0, expires_on: iso(-1) }), []);
  assert.deepEqual(productBadges({ stock: 5, min_stock: 2, expires_on: null }), []);
});

test("ticket: cuerpo de confirmación y coste aproximado de la lista", async () => {
  const { confirmBody, draftLines, estimatedCost } = await import("../src/household/receiptHelpers.js");
  const plan = { store: "Lidl", lines: [
    { index: 0, text: "LECHE", quantity: 6, product: 1, keep: true, name: "Leche" },
    { index: 1, text: "MUG", quantity: 1, product: null, keep: false, name: "Mug" },
  ] };
  const lines = draftLines(plan);
  assert.equal(lines[1].product, "new");
  const body = confirmBody(plan, lines, { store: " ", date: "2026-12-05", total: "7,44", category: "3", payer: "" });
  assert.deepEqual(body.lines[1], { index: 1, keep: false, product: null, name: "Mug", quantity: 1 });
  assert.deepEqual([body.store, body.total, body.category, body.payer, body.inventory], ["Lidl", "7.44", 3, null, true]);
  assert.deepEqual(
    estimatedCost([{ wanted: 6, last_price: "0.94" }, { wanted: 2, last_price: null }, { wanted: 0, last_price: "9.00" }]),
    { total: 5.64, priced: 1, missing: 1 },
  );
  assert.equal(estimatedCost([{ wanted: 1, last_price: null }]), null);
});

// Periodo de presupuesto
import { calendarWindow, dateBounds, defaultDateIn, rangeLabel, shiftDate } from "../src/utils/period.js";

test("periodo: el mes natural no muestra rango y limita al propio mes", () => {
  const window = calendarWindow(2026, 2);
  assert.equal(window.ends_on, "2026-02-28");
  assert.equal(rangeLabel(window), "");
  assert.deepEqual(dateBounds(window, { payroll: true }), { min: "2026-02-01", max: "2026-02-28" });
});

test("periodo: el de nómina muestra sus fechas y admite la nómina adelantada", () => {
  const window = { starts_on: "2026-12-24", ends_on: "2027-01-23", by_payday: true, estimated: false };
  assert.equal(rangeLabel(window), "24 dic – 23 ene");
  assert.equal(shiftDate("2027-01-01", -1), "2026-12-31");
  assert.equal(dateBounds(window).min, "2026-12-24");
  assert.equal(dateBounds(window, { payroll: true }).min, "2026-12-09");
  assert.equal(defaultDateIn(window, "2026-12-30"), "2026-12-30");
  assert.equal(defaultDateIn(window, "2026-12-01"), "2026-12-24");
  assert.equal(defaultDateIn(window, "2027-02-01"), "2027-01-23");
});

// Historial de precios
import { priceChange, priceText } from "../src/household/receiptHelpers.js";

test("precios: por tienda, con el más barato primero, y cambio apreciable", () => {
  const product = {
    last_price: "1.05",
    last_store: "Carrefour",
    prices: {
      change: 12,
      stores: [
        { store: "Lidl", price: "0.94", per_kilo: false },
        { store: "Carrefour", price: "1.05", per_kilo: false },
      ],
    },
  };
  assert.match(priceText(product), /0,94\s€ en Lidl · 1,05\s€ en Carrefour/);
  assert.equal(priceChange(product), "+12 %");
  assert.equal(priceChange({ prices: { change: -8, stores: [] } }), "−8 %");
});

test("precios: sin historial cae al último precio y no marca cambio", () => {
  assert.match(priceText({ last_price: "2.00", last_store: "Lidl" }), /2,00\s€ en Lidl/);
  assert.equal(priceText({ last_price: null }), "");
  assert.equal(priceChange({}), "");
  assert.match(priceText({ prices: { stores: [{ store: "Lidl", price: "1.99", per_kilo: true }] } }), /\/kg en Lidl/);
});

// Sugerencias por tendencia de compra
import { rhythmText, suggestions } from "../src/household/products.js";

test("sugeridos: solo los que toca y no están en la lista; con stock se pregunta", () => {
  const rows = suggestions([
    { id: 1, name: "Leche", wanted: 0, stock: 0, rhythm: { every: 7, since: 9 } },
    { id: 2, name: "Pan", wanted: 1, stock: 0, rhythm: { every: 3, since: 5 } },
    { id: 3, name: "Arroz", wanted: 0, stock: 2, rhythm: { every: 30, since: 60 } },
    { id: 4, name: "Sal", wanted: 0, stock: 1, rhythm: null },
  ]);
  assert.deepEqual(rows.map((row) => [row.product.id, row.ask]), [[3, true], [1, false]]);
  assert.equal(rhythmText({ every: 7, since: 9 }), "Cada 7 días · última compra hace 9");
});

// Lista de la compra por secciones del súper
import { aisleChoice, groupBySection, ownAisles, sectionOf, standardSection, storeSections } from "../src/household/products.js";

test("secciones: orden de recorrido, luego pasillos propios y «Otros» al final", () => {
  assert.equal(storeSections.length, 13);
  assert.deepEqual([storeSections[0], storeSections[12]], ["Fruta y verdura", "Otros"]);
  const groups = groupBySection([
    { name: "Zumo", aisle: "Bebidas" },
    { name: "Papel de cocina", aisle: "" },
    { name: "Yogur", aisle: "Lácteos y huevos" },
    { name: "Tornillos", aisle: "Ferretería" },
    { name: "Manzanas", aisle: "Fruta y verdura" },
    { name: "Huevos", aisle: " lacteos y huevos " },
    { name: "Pilas", aisle: "Otros" },
    { name: "Agua", aisle: "Bebidas" },
    { name: "Jamón", aisle: "Charcutería y quesos" },
    { name: "Aceitunas", aisle: "Bar de abajo" },
    { name: "Bolsas", aisle: null },
    { name: "Ácido bórico" },
    { name: "Pañales", aisle: "Bebé" },
  ]);
  assert.deepEqual(groups.map(([title, rows]) => [title, rows.map((p) => p.name)]), [
    ["Fruta y verdura", ["Manzanas"]],
    ["Charcutería y quesos", ["Jamón"]],
    ["Lácteos y huevos", ["Huevos", "Yogur"]],
    ["Bebidas", ["Agua", "Zumo"]],
    ["Bebé", ["Pañales"]],
    ["Bar de abajo", ["Aceitunas"]],
    ["Ferretería", ["Tornillos"]],
    ["Otros", ["Ácido bórico", "Bolsas", "Papel de cocina", "Pilas"]],
  ]);
});

test("secciones: todas las estándar salen en el orden del contrato y sin productos no hay grupos", () => {
  const mixed = [...storeSections].reverse().map((aisle, i) => ({ name: "P" + i, aisle }));
  assert.deepEqual(groupBySection(mixed).map(([title]) => title), storeSections);
  assert.deepEqual(groupBySection([]), []);
  assert.deepEqual(groupBySection([{ name: "Sal" }]), [["Otros", [{ name: "Sal" }]]]);
});

test("secciones: reconoce las estándar sin tildes ni mayúsculas y separa los pasillos propios", () => {
  assert.equal(standardSection("HIGIENE "), "Higiene");
  assert.equal(standardSection("bebe"), "Bebé");
  assert.equal(standardSection("Mercado"), null);
  assert.equal(standardSection(""), null);
  assert.equal(sectionOf(undefined), "Otros");
  assert.equal(sectionOf(" Mercado "), "Mercado");
  assert.deepEqual(ownAisles(["Mercado", "Lácteos y huevos", "", null, "mercado", "Bazar"]), ["Bazar", "Mercado"]);
});

// Ticket: posible duplicado
import {
  confirmBody as body2,
  draftLines as draft2,
  keepAsNew,
  lineCandidates,
  linkCandidate,
  pickProduct,
  unlinkCandidate,
} from "../src/household/receiptHelpers.js";

test("ticket: vincular una línea nueva a un candidato, deshacer y enviar lo que toca", () => {
  const plan = { store: "Lidl", lines: [
    { index: 0, text: "TEQUEÑOS GOYA", quantity: 1, product: null, keep: true, match: "new", name: "Tequeños",
      candidates: [{ id: 7, name: "Tequeños de queso" }, { id: 8, name: "Tequeños" }] },
    { index: 1, text: "SAL", quantity: 1, product: null, keep: true, match: "new", name: "Sal" },
  ] };
  const [first, second] = draft2(plan);
  assert.deepEqual(lineCandidates(first).map((c) => c.id), [7, 8]);
  assert.deepEqual(lineCandidates(second), []);

  const edited = { ...first, name: "Tequeños Goya" };
  const linked = linkCandidate(edited, first.candidates[0]);
  assert.deepEqual([linked.product, linked.match, linked.name], [7, "chosen", "Tequeños de queso"]);
  assert.deepEqual(lineCandidates(linked), []);
  const send = (rows) => body2(plan, rows, { store: "Lidl", date: "2026-12-05", total: "1", category: "", payer: "" }).lines;
  assert.deepEqual(send([linked, second])[0], { index: 0, keep: true, product: 7, name: "Tequeños de queso", quantity: 1 });

  const undone = unlinkCandidate(linked);
  assert.deepEqual([undone.product, undone.match, undone.name], ["new", "new", "Tequeños Goya"]);
  assert.equal(lineCandidates(undone).length, 2);
  // El nombre editado de un producto nuevo es el que se envía.
  assert.deepEqual(send([undone, second])[0], { index: 0, keep: true, product: null, name: "Tequeños Goya", quantity: 1 });
  assert.equal(unlinkCandidate(second), second);

  // Volver a «Producto nuevo…» en el desplegable también recupera el nombre propuesto.
  assert.equal(pickProduct(linked, "new").name, "Tequeños Goya");
  assert.deepEqual(lineCandidates(keepAsNew(edited)), []);
});

test("ticket: sin candidatos (servidor antiguo) nada cambia, y se toleran datos raros", () => {
  const row = { index: 0, product: "new", match: "new", name: "Sal" };
  assert.deepEqual(lineCandidates(row), []);
  assert.deepEqual(lineCandidates({ ...row, candidates: null }), []);
  assert.deepEqual(lineCandidates({ ...row, candidates: [] }), []);
  const many = [{ id: 1, name: "A" }, null, { id: 1, name: "A" }, { name: "sin id" }, { id: 2, name: " " }, { id: 3, name: "B" }, { id: 4, name: "C" }, { id: 5, name: "D" }];
  assert.deepEqual(lineCandidates({ ...row, candidates: many }).map((c) => c.id), [1, 3, 4]);
  assert.deepEqual(lineCandidates({ ...row, product: 9, candidates: many }), []);
  // El desplegable se comporta como siempre.
  const picked = pickProduct(row, "4", { id: 4, name: "Sal gorda" });
  assert.deepEqual([picked.product, picked.match, picked.name], [4, "chosen", "Sal gorda"]);
});

test("ticket: al volver a «Producto nuevo…» se recupera el nombre que tenía la línea como nueva", () => {
  const row = { index: 0, product: "new", match: "new", name: "Sal fina", candidates: [{ id: 7, name: "Sal" }] };
  // Elegir uno existente en el desplegable y volver.
  const picked = pickProduct(row, "4", { id: 4, name: "Sal gorda" });
  assert.deepEqual([pickProduct(picked, "new").product, pickProduct(picked, "new").name], ["new", "Sal fina"]);
  // Vincular A, cambiar a B y volver: sigue siendo el nombre propuesto, no el de A ni el de B.
  const viaB = pickProduct(linkCandidate(row, row.candidates[0]), "4", { id: 4, name: "Sal gorda" });
  assert.deepEqual([viaB.product, viaB.name, viaB.linked], [4, "Sal gorda", null]);
  assert.equal(pickProduct(viaB, "new").name, "Sal fina");
  // Una línea que ya llegó emparejada no tiene nombre propio que recuperar: conserva el suyo.
  const known = { index: 1, product: 1, match: "learned", name: "Leche" };
  assert.deepEqual([pickProduct(known, "new").product, pickProduct(known, "new").name], ["new", "Leche"]);
  // Lo elegido a mano no lleva la etiqueta «Sugerido» y lo que se envía no cambia.
  assert.equal(pickProduct(known, "4", { id: 4, name: "Sal gorda" }).match, "chosen");
});

test("ticket: ids de candidato como texto o número y nombre vacío no rompen nada", () => {
  const row = { index: 0, product: "new", match: "new", name: "Sal", candidates: [{ id: "7", name: "Sal" }, { id: 7, name: "Sal" }, { id: "8", name: "Sal gorda" }] };
  assert.deepEqual(lineCandidates(row).map((c) => c.id), ["7", "8"]);
  assert.equal(linkCandidate(row, row.candidates[0]).product, 7);
  const plan = { store: "Lidl", lines: [{ index: 0, text: "???", quantity: 1, product: null, keep: true, match: "new", name: null }] };
  const lines = draft2(plan);
  assert.equal(lines[0].name, "");
  assert.equal(body2(plan, lines, { store: "Lidl", date: "2026-12-05", total: "1", category: "", payer: "" }).lines[0].name, "");
  assert.equal(body2(plan, plan.lines, { store: "Lidl", date: "2026-12-05", total: "1", category: "", payer: "" }).lines[0].name, "");
});

test("secciones: los pasillos antiguos casi iguales caen en su sección solo al agrupar", () => {
  const old = { "Lácteos": "Lácteos y huevos", Fruta: "Fruta y verdura", Frutas: "Fruta y verdura", Verdura: "Fruta y verdura",
    Carne: "Carne y pescado", Pescado: "Carne y pescado", Bebidas: "Bebidas", Congelado: "Congelados", Limpieza: "Limpieza",
    Higiene: "Higiene", Pan: "Panadería" };
  Object.entries(old).forEach(([aisle, section]) => assert.equal(sectionOf(aisle), section, aisle));
  const groups = groupBySection([
    { name: "Yogur", aisle: "Lácteos" },
    { name: "Leche", aisle: "Lácteos y huevos" },
    { name: "Barra", aisle: "pan" },
    { name: "Merluza", aisle: "Pescado" },
    { name: "Pollo", aisle: "carne" },
  ]);
  assert.deepEqual(groups.map(([title, rows]) => [title, rows.map((p) => p.name)]), [
    ["Panadería", ["Barra"]],
    ["Carne y pescado", ["Merluza", "Pollo"]],
    ["Lácteos y huevos", ["Leche", "Yogur"]],
  ]);
  // El dato no se reescribe: en la ficha «Lácteos» sigue siendo una sección propia.
  assert.equal(standardSection("Lácteos"), null);
  assert.deepEqual(ownAisles(["Lácteos"]), ["Lácteos"]);
});

test("secciones: dobles espacios y variantes de una sección propia", () => {
  assert.equal(standardSection("Lácteos   y  huevos"), "Lácteos y huevos");
  assert.equal(sectionOf(" Mercado   del  barrio "), "Mercado del barrio");
  assert.equal(groupBySection([{ name: "A", aisle: "Mercado  del barrio" }, { name: "B", aisle: "mercado del barrio" }]).length, 1);
  // Ficha: el desplegable siempre tiene seleccionada la sección del producto.
  const own = ownAisles(["mercado", "Mercado", "Bazar"]);
  assert.deepEqual(own, ["Bazar", "mercado"]);
  assert.equal(aisleChoice("Mercado", own), "mercado");
  assert.equal(aisleChoice("mercado", ownAisles(["mercado", "Mercado"])), "mercado");
  assert.equal(aisleChoice("HIGIENE"), "Higiene");
  assert.equal(aisleChoice("Otros"), "");
  assert.equal(aisleChoice(""), "");
  assert.equal(aisleChoice(null), "");
});
