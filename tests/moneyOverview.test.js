import test from "node:test";
import assert from "node:assert/strict";
import {
  categoryRows,
  foldRows,
  headlineLines,
  latestExpenses,
  localToday,
  payerRows,
  plannedByCategory,
  spendingHeadline,
  splitByDate,
  upcomingPayments,
} from "../src/household/moneyOverview.js";
import { buildMonthlyBudgetSummary } from "../src/utils/budgetSummary.js";
import { getPayerDisplayName, getPersonInitials, getPersonName } from "../src/utils/payers.js";

const TODAY = "2026-12-06";
const expense = (id, date, amount, extra = {}) => ({ id, date, amount: String(amount), ...extra });

test("localToday usa la fecha local, no UTC", () => {
  assert.equal(localToday(new Date(2026, 11, 6, 0, 30)), "2026-12-06");
  assert.equal(localToday(new Date(2026, 0, 9, 23, 59)), "2026-01-09");
});

test("los gastos con fecha futura salen de «Últimos gastos»", () => {
  const rows = [
    expense(1, "2026-12-31", 300, { description: "Pago total de hipoteca" }),
    expense(2, "2026-12-06", 10),
    expense(3, "2026-12-05", 20),
    expense(4, "2026-12-07", 40),
    expense(5, "2026-12-06", 5),
  ];
  const { past, upcoming } = splitByDate(rows, TODAY);
  assert.deepEqual(past.map((e) => e.id), [2, 3, 5]);
  assert.deepEqual(upcoming.map((e) => e.id), [1, 4]);
  // Hoy cuenta como ya ocurrido; orden descendente por fecha y, a igualdad, por id.
  assert.deepEqual(latestExpenses(rows, TODAY).map((e) => e.id), [5, 2, 3]);
});

test("«Últimos gastos» muestra como mucho 8 y no repite ids", () => {
  const rows = Array.from({ length: 12 }, (_, i) => expense(i + 1, "2026-12-0" + ((i % 6) + 1), 1));
  rows.push(expense(1, "2026-12-01", 1));
  const latest = latestExpenses(rows, TODAY);
  assert.equal(latest.length, 8);
  assert.equal(new Set(latest.map((e) => e.id)).size, 8);
  assert.equal(latest[0].date, "2026-12-06");
});

test("«Próximos pagos»: orden ascendente, máximo 5 y cuenta del resto", () => {
  const rows = [
    expense(1, "2026-12-31", 100),
    expense(2, "2026-12-10", 50.5),
    expense(3, "2026-12-20", 1),
    expense(4, "2026-12-08", 1),
    expense(5, "2026-12-09", 1),
    expense(6, "2026-12-15", 1),
    expense(7, "2026-12-25", 1),
    expense(8, "2026-12-01", 999),
  ];
  const next = upcomingPayments(rows, TODAY);
  assert.deepEqual(next.rows.map((e) => e.id), [4, 5, 2, 6, 3]);
  assert.equal(next.more, 2);
  assert.equal(next.count, 7);
  assert.equal(next.total, 15550);
  assert.deepEqual(upcomingPayments([expense(8, "2026-12-01", 9)], TODAY), {
    rows: [],
    more: 0,
    count: 0,
    total: 0,
  });
});

const budget = {
  actual_spent: "1946.51",
  total_spent: "1946.51",
  total_planned: "2500.00",
  planned: [
    { id: 1, category: 1, category_name: "Alimentación", planned_amount: "400.00", paid_amount: "450.00" },
    { id: "plan-2", category: 2, category_name: "Ocio", planned_amount: "100.00", paid_amount: "80.00", is_completed: true },
  ],
  recurring: [
    { id: 7, name: "Hipoteca", category: 3, category_name: "Vivienda", planned_amount: "1900.00", paid_amount: "0" },
    { id: 8, name: "Luz", category: 3, category_name: "Vivienda", planned_amount: "100.00", paid_amount: "0" },
  ],
};

test("la cifra principal coincide con la de Presupuesto (misma fuente y misma fórmula)", () => {
  const head = spendingHeadline(budget, [expense(1, "2026-12-01", 5)]);
  // Lo que pinta Budget.jsx: actualSpent y adjustedPlannedBudget del mismo resumen.
  const same = buildMonthlyBudgetSummary({
    plannedBudget: Number(budget.total_planned),
    plannedExpenses: budget.planned,
    recurringPayments: budget.recurring,
    actualSpent: Number(budget.actual_spent),
  });
  assert.equal(head.spent, Math.round(same.actualSpent * 100));
  assert.equal(head.planned, Math.round(same.adjustedPlannedBudget * 100));
  assert.equal(head.spent, 194651); // no la suma de la lista de gastos
  assert.equal(head.planned, 248000); // 2500 − 20 del pago cerrado por 80 €
  assert.equal(head.remaining, 53349);
  assert.equal(head.percent, Math.round(same.budgetUsagePercentage));
  assert.equal(head.over, false);
  assert.equal(head.hasBudget, true);
});

test("la cifra principal usa total_spent si falta actual_spent e incluye pagos futuros", () => {
  assert.equal(spendingHeadline({ total_spent: "10.10", total_planned: "5" }, []).spent, 1010);
  // Sin /budget/: suma de todos los gastos del mes, futuros incluidos.
  const head = spendingHeadline(null, [expense(1, "2026-12-01", "0.10"), expense(2, "2026-12-31", "0.20"), expense(2, "2026-12-31", "0.20")]);
  assert.equal(head.spent, 30);
  assert.equal(head.count, 2);
});

test("sin presupuesto no hay barra ni «de 0 €»", () => {
  for (const empty of [null, { actual_spent: "12.00", total_planned: 0, planned: [], recurring: [] }]) {
    const head = spendingHeadline(empty, [expense(1, "2026-12-01", 12)]);
    assert.equal(head.hasBudget, false);
    assert.equal(head.spent, 1200);
    assert.equal(head.percent, 0);
    assert.equal(head.over, false);
  }
});

test("presupuesto superado", () => {
  const head = spendingHeadline({ actual_spent: "120", total_planned: "100", planned: [], recurring: [] });
  assert.equal(head.over, true);
  assert.equal(head.percent, 100);
  assert.equal(head.remaining, -2000);
});

const categories = [
  { id: 1, name: "Alimentación" },
  { id: 2, name: "Ocio" },
  { id: 3, name: "Vivienda" },
  { id: 4, name: "Salud" },
];

test("previsto por categoría suma fijos y planificados, y cuadra con el total", () => {
  const planned = plannedByCategory(budget, categories);
  assert.deepEqual(planned.get("id:1"), { name: "Alimentación", planned: 40000 });
  assert.equal(planned.get("id:2").planned, 8000); // cerrado: lo pagado
  assert.equal(planned.get("id:3").planned, 200000);
  const total = Array.from(planned.values()).reduce((a, b) => a + b.planned, 0);
  assert.equal(total, spendingHeadline(budget).planned);
});

test("«Por categoría»: de mayor a menor, con previsto, exceso y barra", () => {
  const rows = categoryRows(
    [
      expense(1, "2026-12-01", "0.10", { category: 4 }),
      expense(2, "2026-12-02", "0.20", { category: 4 }),
      expense(3, "2026-12-02", 450, { category_detail: { id: 1, name: "Alimentación" } }),
      expense(4, "2026-12-31", 950, { category: 3, category_name: "Vivienda" }),
      expense(5, "2026-12-03", 30, {}),
      expense(5, "2026-12-03", 30, {}),
    ],
    budget,
    categories,
  );
  // «Ocio» tiene previsto y ningún gasto: sale al final, con 0 € de 80 €.
  assert.deepEqual(rows.map((r) => r.name), ["Vivienda", "Alimentación", "Sin categoría", "Salud", "Ocio"]);
  const [home, food, none, health, leisure] = rows;
  assert.deepEqual([leisure.spent, leisure.planned, leisure.share, leisure.over, leisure.scale], [0, 8000, 0, false, "planned"]);
  // La suma de previstos de las filas cuadra con el «de Y €» del héroe.
  assert.equal(rows.reduce((sum, r) => sum + r.planned, 0), spendingHeadline(budget).planned);
  assert.equal(home.scale, "planned");
  assert.deepEqual([home.spent, home.planned, home.over, home.share], [95000, 200000, false, 48]);
  assert.deepEqual([food.spent, food.planned, food.over, food.excess, food.share], [45000, 40000, true, 5000, 100]);
  // Sin previsto: barra tenue, relativa a la categoría de mayor gasto (950 €).
  assert.deepEqual([none.spent, none.planned, none.over, none.count, none.share, none.scale], [3000, 0, false, 1, 3, "relative"]);
  assert.deepEqual([health.spent, health.count, health.name], [30, 2, "Salud"]); // céntimos enteros
});

test("una categoría se agrupa aunque llegue con formas distintas", () => {
  const rows = categoryRows(
    [
      expense(1, "2026-12-01", 1, { category: 2 }),
      expense(2, "2026-12-01", 2, { category: "2" }),
      expense(3, "2026-12-01", 3, { category_detail: { id: 2, name: "Ocio" } }),
      expense(4, "2026-12-01", 4, { category: { id: 2, name: "Ocio" } }),
    ],
    null,
    categories,
  );
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].name, rows[0].spent, rows[0].count, rows[0].share], ["Ocio", 1000, 4, 100]);
});

test("máximo 6 categorías a la vista; el resto, plegado", () => {
  const rows = Array.from({ length: 9 }, (_, i) => ({ key: "k" + i }));
  const fold = foldRows(rows);
  assert.equal(fold.top.length, 6);
  assert.equal(fold.rest.length, 3);
  assert.equal(fold.count, 9);
  assert.deepEqual(foldRows(rows.slice(0, 6)).rest, []);
});

test("«Quién ha pagado» agrupa por persona, usa su nombre y no cuenta pagos futuros", () => {
  const juan = { id: 1, username: "jcruz", display_name: "Juan Cruz" };
  const blanca = { id: 2, username: "bpariona", first_name: "Blanca", display_name: "bpariona" };
  const rows = payerRows(
    [
      expense(1, "2026-12-01", 10, { payer_detail: juan }),
      expense(2, "2026-12-02", 35, { payer_detail: blanca }),
      expense(3, "2026-12-03", 5, { payer_detail: juan }),
      expense(4, "2026-12-31", 900, { payer_detail: juan }),
      expense(5, "2026-12-03", 7),
    ],
    TODAY,
  );
  assert.deepEqual(rows, [
    { key: "id:2", name: "Blanca", total: 3500, count: 1 },
    { key: "id:1", name: "Juan Cruz", total: 1500, count: 2 },
  ]);
});

test("nombre de persona: display_name, luego nombre, y el usuario solo al final", () => {
  assert.equal(getPayerDisplayName({ id: 1, username: "jcruz", display_name: "Juan Carlos", first_name: "Juan" }), "Juan Carlos");
  assert.equal(getPayerDisplayName({ id: 1, username: "jcruz", full_name: "Juan Cruz" }), "Juan Cruz");
  assert.equal(getPayerDisplayName({ id: 1, username: "jcruz", first_name: "Juan", last_name: "Cruz" }), "Juan Cruz");
  assert.equal(getPayerDisplayName({ id: 1, username: "jcruz", first_name: " Juan " }), "Juan");
  // El backend pone el usuario en display_name si no hay nombre: gana el nombre real.
  assert.equal(getPayerDisplayName({ username: "jcruz", display_name: "jcruz", first_name: "Juan" }), "Juan");
  assert.equal(getPayerDisplayName({ id: 1, username: "jcruz", display_name: "jcruz" }), "jcruz");
  assert.equal(getPayerDisplayName({ id: 1, email: "j@example.com" }), "j@example.com");
  assert.equal(getPayerDisplayName({ id: 7 }), "Pagador #7");
  assert.equal(getPayerDisplayName(null), "Sin nombre");
  assert.equal(getPersonName(null), "");
  assert.equal(getPersonInitials({ display_name: "Juan Cruz" }), "JC");
  assert.equal(getPersonInitials({ username: "bpariona" }), "BP");
});

test("categorías que ya no existen se juntan en una sola fila «Sin categoría»", () => {
  const rows = categoryRows(
    [
      expense(1, "2026-12-01", 5, { category: 98 }),
      expense(2, "2026-12-01", 6, { category: 99 }),
      expense(3, "2026-12-01", 7, {}),
      expense(4, "2026-12-01", 8, { category: 1 }),
    ],
    { planned: [{ id: 5, category: 97, planned_amount: "10" }], recurring: [] },
    categories,
  );
  assert.deepEqual(rows.map((r) => [r.name, r.spent, r.count, r.planned]), [
    ["Sin categoría", 1800, 3, 1000],
    ["Alimentación", 800, 1, 0],
  ]);
});

const fmt = (cents) => (cents / 100).toFixed(2).replace(".", ",") + " €";

test("líneas del héroe: resto del presupuesto y pagos previstos en líneas separadas", () => {
  const head = spendingHeadline({ actual_spent: "2064.50", total_planned: "2500", planned: [], recurring: [] });
  assert.deepEqual(headlineLines(head, 120500, fmt), {
    main: "Os quedan 435,50 € del presupuesto",
    tone: "ok",
    note: "De lo gastado, 1205,00 € son pagos previstos que aún no han salido.",
    warning: null,
  });
  assert.equal(headlineLines(head, 0, fmt).note, null);
});

test("líneas del héroe: «os pasaréis» si solo se supera por los pagos futuros", () => {
  const head = spendingHeadline({ actual_spent: "3064.50", total_planned: "2500", planned: [], recurring: [] });
  // Lo ya salido (3064,50 − 1205,00) no supera los 2500 €.
  assert.equal(headlineLines(head, 120500, fmt).main, "Con los pagos previstos os pasaréis 564,50 €");
  // Justo en el límite sigue siendo futuro.
  assert.equal(headlineLines(head, 56450, fmt).main, "Con los pagos previstos os pasaréis 564,50 €");
  // Lo ya salido ya lo supera.
  assert.equal(headlineLines(head, 56449, fmt).main, "Os habéis pasado 564,50 €");
  assert.equal(headlineLines(head, 0, fmt).main, "Os habéis pasado 564,50 €");
  // La barra avisa en naranja si aún no se ha superado y va en rojo solo si ya se superó.
  assert.equal(headlineLines(head, 120500, fmt).tone, "warn");
  assert.equal(headlineLines(head, 0, fmt).tone, "over");
});

test("líneas del héroe: sin presupuesto, vacío y presupuesto que no cargó", () => {
  const some = spendingHeadline({ actual_spent: "12", total_planned: 0 }, [expense(1, "2026-12-01", 12)]);
  assert.deepEqual(headlineLines(some, 0, fmt), { main: "1 movimiento", tone: "ok", note: null, warning: null });
  assert.equal(some.empty, false);

  const empty = spendingHeadline({ actual_spent: 0, total_planned: 0 }, []);
  assert.equal(empty.empty, true);
  assert.equal(headlineLines(empty, 0, fmt).main, "Aún no hay gastos este mes");

  const failed = spendingHeadline(null, [expense(1, "2026-12-01", 12), expense(2, "2026-12-02", 3)]);
  assert.equal(failed.budgetMissing, true);
  assert.deepEqual(headlineLines(failed, 0, fmt), {
    main: "2 movimientos",
    tone: "ok",
    note: null,
    warning: "No se pudo cargar el presupuesto.",
  });
  // Con presupuesto y sin gastos no es «vacío»: se ve 0 € de Y €.
  assert.equal(spendingHeadline({ actual_spent: 0, total_planned: "100" }, []).empty, false);
});

test("un gasto sin fecha no rompe nada y cuenta como ya ocurrido", () => {
  const rows = [expense(1, undefined, 5), expense(2, "2026-12-05", 6), expense(3, null, 7)];
  assert.deepEqual(latestExpenses(rows, TODAY).map((e) => e.id), [2, 3, 1]);
  assert.equal(upcomingPayments(rows, TODAY).count, 0);
});
