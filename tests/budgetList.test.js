import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPaymentRow,
  classifyPayment,
  dueDateInWindow,
  formatDifference,
  formatEuros,
  formatMoney,
  formatShortDate,
  getPaymentState,
  getPendingCents,
  groupPayments,
  groupSummary,
  isPendingState,
  pendingCaption,
  resolveDueDate,
  summarizePending,
  toCents,
} from "../src/utils/budgetList.js";

const TODAY = "2026-12-06";
const DECEMBER = { starts_on: "2026-12-01", ends_on: "2026-12-31" };
const plain = (text) => text.replace(/\s/g, " ");

function fixed(id, name, status, { planned = "100.00", paid = "0.00", pending, dueDate = null } = {}) {
  return buildPaymentRow({
    key: `recurring-${id}`,
    type: "recurring",
    label: name,
    dueDate,
    item: {
      id, name, payment_status: status, planned_amount: planned, paid_amount: paid,
      pending_amount: pending ?? (Number(planned) - Number(paid)).toFixed(2),
    },
  });
}

test("los importes se convierten a céntimos enteros", () => {
  assert.equal(toCents("0.10"), 10);
  assert.equal(toCents("19.99"), 1999);
  assert.equal(toCents(1234.56), 123456);
  assert.equal(toCents(null), 0);
  assert.equal(toCents("abc"), 0);
});

test("los totales se suman en céntimos, sin errores de coma flotante", () => {
  const rows = [
    fixed(1, "Luz", "pending", { planned: "0.10" }),
    fixed(2, "Agua", "pending", { planned: "0.20" }),
    fixed(3, "Gas", "covered", { planned: "0.10", paid: "0.10" }),
    fixed(4, "Internet", "covered", { planned: "0.20", paid: "0.20" }),
  ];
  const groups = groupPayments(rows, { today: TODAY });

  assert.equal(groups.pending.totalCents, 30);
  assert.equal(groups.paid.totalCents, 30);
  assert.ok(Number.isInteger(groups.pending.totalCents));
});

test("el resumen de grupo usa euros en formato español y singular o plural", () => {
  assert.equal(plain(groupSummary(9, 81230, "pendiente", "pendientes")), "9 pendientes · 812,30 €");
  assert.equal(plain(groupSummary(17, 123456, "pagado", "pagados")), "17 pagados · 1.234,56 €");
  assert.equal(plain(groupSummary(1, 4000, "pagado", "pagados")), "1 pagado · 40,00 €");
  assert.equal(plain(formatEuros(0)), "0,00 €");
});

test("pendiente, pagado, superado y cerrado van a su grupo", () => {
  const rows = [
    fixed(1, "Alquiler", "pending"),
    fixed(2, "Luz", "covered", { paid: "100.00" }),
    fixed(3, "Agua", "exceeded", { paid: "120.00", pending: "0.00" }),
    fixed(4, "Gimnasio", "completed", { paid: "30.00", pending: "0.00" }),
  ];
  const groups = groupPayments(rows, { today: TODAY });

  assert.deepEqual(groups.pending.rows.map((row) => row.label), ["Alquiler"]);
  assert.deepEqual(groups.paid.rows.map((row) => row.label), ["Luz", "Agua", "Gimnasio"]);
  assert.equal(groups.pending.count, 1);
  assert.equal(groups.paid.count, 3);
  assert.equal(groups.paid.totalCents, 25000);
});

test("un pago parcial sigue en Pendientes y solo suma lo que falta", () => {
  const partial = fixed(1, "Seguro", "partially_paid", { planned: "300.00", paid: "120.50" });
  const groups = groupPayments([partial], { today: TODAY });

  assert.equal(classifyPayment(partial, TODAY), "pending");
  assert.equal(groups.pending.count, 1);
  assert.equal(groups.pending.totalCents, 17950);
  assert.equal(groups.paid.count, 0);
  assert.equal(groups.paid.rowsCents, 0);
});

test("el total de Pagados es todo lo pagado: sus filas más lo abonado de los pagos a medias", () => {
  const rows = [
    fixed(1, "Seguro", "partially_paid", { planned: "300.00", paid: "120.50" }),
    fixed(2, "Luz", "covered", { planned: "72.40", paid: "72.40" }),
    fixed(3, "Agua", "pending", { planned: "31.20" }),
    buildPaymentRow({ key: "v1", type: "variable", label: "Café", item: { amount: "2.10" } }),
  ];
  const groups = groupPayments(rows, { today: TODAY });
  const everythingPaid = rows.reduce((sum, row) => sum + row.paidCents, 0);

  assert.equal(groups.paid.count, 2);
  assert.equal(groups.paid.rowsCents, 7450);
  assert.equal(groups.paid.partialCents, 12050);
  assert.equal(groups.paid.partialCount, 1);
  assert.equal(groups.paid.totalCents, 19500);
  assert.equal(groups.paid.totalCents, everythingPaid); // cuadra con el gasto real
  assert.equal(groups.pending.totalCents, 17950 + 3120);
});

test("un estado que no conocemos se trata como pendiente, nunca como pagado", () => {
  const odd = fixed(1, "Raro", "on_hold", { planned: "50.00", paid: "0.00" });
  const groups = groupPayments([odd], { today: TODAY });

  assert.equal(isPendingState("on_hold"), true);
  assert.equal(isPendingState("covered"), false);
  assert.equal(isPendingState("exceeded"), false);
  assert.equal(isPendingState("completed"), false);
  assert.equal(classifyPayment(odd, TODAY), "pending");
  assert.equal(groups.pending.count, 1);
  assert.equal(groups.paid.count, 0);
});

test("la línea de fecha dice cuándo vence y, en un pago a medias, lo que falta", () => {
  const rows = [
    fixed(1, "Comunidad", "pending", { dueDate: "2026-12-03" }),
    fixed(2, "Seguro", "partially_paid", { planned: "300.00", paid: "120.50", dueDate: "2026-12-05" }),
    fixed(3, "Luz", "pending", { dueDate: "2026-12-12" }),
    fixed(4, "Coche", "partially_paid", { planned: "300.00", paid: "120.50", dueDate: "2026-12-20" }),
    fixed(5, "Alimentación", "partially_paid", { planned: "450.00", paid: "310.25" }),
    fixed(6, "Regalos", "pending"),
  ];
  const captions = groupPayments(rows, { today: TODAY }).pending.rows.map((row) => plain(pendingCaption(row)));

  assert.deepEqual(captions, [
    "Venció el 3 dic",
    "Venció el 5 dic · faltan 179,50 €",
    "Vence el 12 dic",
    "Vence el 20 dic · faltan 179,50 €",
    "", // Regalos: sin fecha y sin nada pagado
    "Faltan 139,75 €",
  ]);
});

test("se señala dónde empiezan los pendientes sin fecha, solo con el orden por fecha", () => {
  const dated = fixed(1, "Luz", "pending", { dueDate: "2026-12-12" });
  const undated = fixed(2, "Regalos", "pending");
  const other = fixed(3, "Ocio", "pending");

  assert.equal(groupPayments([undated, dated, other], { today: TODAY }).pending.firstUndatedIndex, 1);
  assert.equal(groupPayments([undated, other], { today: TODAY }).pending.firstUndatedIndex, -1);
  assert.equal(groupPayments([dated], { today: TODAY }).pending.firstUndatedIndex, -1);
  assert.equal(groupPayments([undated, dated], { today: TODAY, sort: "name_asc" }).pending.firstUndatedIndex, -1);
});

test("el resumen de lo que falta cuenta partidas y pagos fijos sin filtrar", () => {
  const summary = summarizePending([
    { payment_status: "pending", planned_amount: "85.00", paid_amount: "0", pending_amount: "85.00" },
    { payment_status: "partially_paid", planned_amount: "300.00", paid_amount: "120.50", pending_amount: "179.50" },
    { payment_status: "covered", planned_amount: "10.00", paid_amount: "10.00", pending_amount: "0.00" },
  ]);

  assert.deepEqual(summary, { plannedCount: 3, count: 2, totalCents: 26450 });
  assert.deepEqual(summarizePending([]), { plannedCount: 0, count: 0, totalCents: 0 });
});

test("un pago parcial cerrado a mano pasa a Pagados con lo realmente pagado", () => {
  const closed = fixed(1, "Seguro", "completed", { planned: "300.00", paid: "120.50", pending: "0.00" });
  const groups = groupPayments([closed], { today: TODAY });

  assert.equal(groups.pending.count, 0);
  assert.equal(groups.paid.totalCents, 12050);
});

test("vencido: pendiente con fecha anterior a hoy; hoy todavía no lo es", () => {
  const late = fixed(1, "Comunidad", "pending", { dueDate: "2026-12-05" });
  const dueToday = fixed(2, "Luz", "pending", { dueDate: TODAY });
  const paidLate = fixed(3, "Agua", "covered", { paid: "100.00", dueDate: "2026-12-02" });
  const partialLate = fixed(4, "Seguro", "partially_paid", { paid: "10.00", dueDate: "2026-12-01" });

  assert.equal(classifyPayment(late, TODAY), "overdue");
  assert.equal(classifyPayment(dueToday, TODAY), "pending");
  assert.equal(classifyPayment(paidLate, TODAY), "paid");
  assert.equal(classifyPayment(partialLate, TODAY), "overdue");

  const groups = groupPayments([late, dueToday, paidLate, partialLate], { today: TODAY });
  assert.equal(groups.pending.overdueCount, 2);
  assert.deepEqual(groups.pending.rows.map((row) => [row.label, row.overdue]), [
    ["Seguro", true], ["Comunidad", true], ["Luz", false],
  ]);
});

test("sin fecha nunca está vencido y va al final de Pendientes", () => {
  const rows = [
    fixed(1, "Alimentación", "pending"),
    fixed(2, "Internet", "pending", { dueDate: "2026-12-20" }),
    fixed(3, "Alquiler", "pending", { dueDate: "2026-12-10" }),
    fixed(4, "Ocio", "partially_paid", { paid: "5.00" }),
  ];
  const groups = groupPayments(rows, { today: TODAY });

  assert.deepEqual(groups.pending.rows.map((row) => row.label), ["Alquiler", "Internet", "Alimentación", "Ocio"]);
  assert.equal(groups.pending.overdueCount, 0);
  assert.equal(classifyPayment(rows[0], TODAY), "pending");
});

test("los demás órdenes se aplican dentro de cada grupo", () => {
  const rows = [
    fixed(1, "Luz", "pending", { planned: "50.00", dueDate: "2026-12-10" }),
    fixed(2, "Alquiler", "pending", { planned: "900.00", dueDate: "2026-12-20" }),
    fixed(3, "Agua", "covered", { planned: "20.00", paid: "20.00" }),
    fixed(4, "Zumba", "covered", { planned: "30.00", paid: "30.00" }),
  ];
  const byAmount = groupPayments(rows, { today: TODAY, sort: "amount_desc" });
  const byName = groupPayments(rows, { today: TODAY, sort: "name_desc" });

  assert.deepEqual(byAmount.pending.rows.map((row) => row.label), ["Alquiler", "Luz"]);
  assert.deepEqual(byAmount.paid.rows.map((row) => row.label), ["Zumba", "Agua"]);
  assert.deepEqual(byName.pending.rows.map((row) => row.label), ["Luz", "Alquiler"]);
  assert.deepEqual(byName.paid.rows.map((row) => row.label), ["Zumba", "Agua"]);
});

test("los gastos variables cuentan como pagados y van detrás, en su orden", () => {
  const rows = [
    buildPaymentRow({ key: "v1", type: "variable", label: "Zapatos", item: { amount: "59.90", date: "2026-12-04" } }),
    buildPaymentRow({ key: "v2", type: "variable", label: "Café", item: { amount: "2.10", date: "2026-12-01" } }),
    fixed(1, "Luz", "covered", { paid: "100.00" }),
  ];
  const groups = groupPayments(rows, { today: TODAY, sort: "name_asc" });

  assert.equal(groups.pending.count, 0);
  assert.deepEqual(groups.paid.rows.map((row) => row.label), ["Luz", "Zapatos", "Café"]);
  assert.equal(groups.paid.totalCents, 16200);
});

test("sin estado del backend se calcula con céntimos", () => {
  assert.equal(getPaymentState({ planned_amount: "0.30", spent_amount: 0.1 + 0.2 }), "covered");
  assert.equal(getPaymentState({ planned_amount: "50", spent_amount: "0" }), "pending");
  assert.equal(getPaymentState({ planned_amount: "50", spent_amount: "20" }), "partially_paid");
  assert.equal(getPaymentState({ planned_amount: "50", spent_amount: "70" }), "exceeded");
  assert.equal(getPaymentState({ planned_amount: "50", spent_amount: "20", is_completed: true }), "completed");
  assert.equal(getPaymentState({ payment_status: "covered", spent_amount: "0" }), "covered");
  assert.equal(getPendingCents({ planned_amount: "50", spent_amount: "20" }), 3000);
  assert.equal(getPendingCents({ planned_amount: "50", spent_amount: "70" }), 0);
  assert.equal(getPendingCents({ remaining_amount: "-5.00" }), 0);
});

test("el día de cobro se coloca dentro del periodo", () => {
  assert.equal(dueDateInWindow(5, DECEMBER), "2026-12-05");
  // Periodo por nómina: del 24 de diciembre al 23 de enero.
  const payday = { starts_on: "2026-12-24", ends_on: "2027-01-23" };
  assert.equal(dueDateInWindow(28, payday), "2026-12-28");
  assert.equal(dueDateInWindow(5, payday), "2027-01-05");
  // Un día que el mes no tiene pasa al último día.
  assert.equal(dueDateInWindow(31, { starts_on: "2027-02-01", ends_on: "2027-02-28" }), "2027-02-28");
  assert.equal(dueDateInWindow(null, DECEMBER), null);
  assert.equal(dueDateInWindow(40, DECEMBER), null);
  assert.equal(dueDateInWindow(5, null), null);
});

test("la fecha prevista sale del pago, de su día o del mapa de días", () => {
  assert.equal(resolveDueDate({ id: 1, due_date: "2026-12-09T00:00:00Z" }, { window: DECEMBER }), "2026-12-09");
  assert.equal(resolveDueDate({ id: 1, due_day: 12 }, { window: DECEMBER }), "2026-12-12");
  assert.equal(resolveDueDate({ id: 7 }, { window: DECEMBER, dueDays: { 7: 3 } }), "2026-12-03");
  assert.equal(resolveDueDate({ id: 8 }, { window: DECEMBER, dueDays: { 7: 3 } }), null);
  assert.equal(formatShortDate("2026-12-05"), "5 dic");
  assert.equal(formatShortDate(null), "");
});

test("los importes sueltos y las diferencias se escriben en formato español", () => {
  assert.equal(plain(formatMoney("85.00")), "85,00 €");
  assert.equal(plain(formatMoney(2116.23)), "2.116,23 €");
  assert.equal(plain(formatMoney(null)), "0,00 €");
  assert.equal(plain(formatMoney(-12.5)), "-12,50 €");
  assert.equal(plain(formatDifference("72.40")), "72,40 € menos de lo planificado");
  assert.equal(plain(formatDifference("-15.5")), "15,50 € por encima de lo planificado");
  assert.equal(formatDifference(0), "Coincide con lo planificado");
});
