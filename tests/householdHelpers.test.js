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
