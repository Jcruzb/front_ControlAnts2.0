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
