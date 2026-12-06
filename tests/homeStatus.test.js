import test from "node:test";
import assert from "node:assert/strict";
import {
  CHECK_LIMIT,
  PENDING_LIMIT,
  daysLeftText,
  dueTasks,
  euros,
  fixedPayments,
  monthSentence,
  monthStatus,
  nameList,
  pendingRows,
  periodDays,
  rankIssues,
  shortcuts,
  shownSpent,
} from "../src/household/homeStatus.js";
import { spendingHeadline } from "../src/household/moneyOverview.js";
import { calendarWindow } from "../src/utils/period.js";

const plain = (text) => text.replace(/ | /g, " ");
const DECEMBER = calendarWindow(2026, 12);
const PAYDAY = { year: 2026, month: 12, starts_on: "2026-11-24", ends_on: "2026-12-23", by_payday: true };
const budgetOf = (spent, planned) => ({ actual_spent: String(spent), total_planned: String(planned), planned: [], recurring: [] });

test("días del periodo: mes natural", () => {
  assert.deepEqual(periodDays(DECEMBER, "2026-12-06"), { total: 31, left: 25, elapsed: 6 });
  assert.deepEqual(periodDays(DECEMBER, "2026-12-01"), { total: 31, left: 30, elapsed: 1 });
  assert.deepEqual(periodDays(DECEMBER, "2026-12-31"), { total: 31, left: 0, elapsed: 31 });
});

test("días del periodo: de nómina a nómina, cruzando de mes y de año", () => {
  assert.deepEqual(periodDays(PAYDAY, "2026-12-06"), { total: 30, left: 17, elapsed: 13 });
  assert.deepEqual(periodDays(PAYDAY, "2026-11-24"), { total: 30, left: 29, elapsed: 1 });
  const newYear = { starts_on: "2026-12-24", ends_on: "2027-01-23" };
  assert.deepEqual(periodDays(newYear, "2027-01-22"), { total: 31, left: 1, elapsed: 30 });
  // Cambio de hora (último domingo de marzo): no baila ningún día.
  assert.equal(periodDays({ starts_on: "2026-03-01", ends_on: "2026-03-31" }, "2026-03-28").left, 3);
});

test("días del periodo: nómina retrasada, fuera de rango y sin fechas", () => {
  // La nómina se retrasa: el periodo previsto ya terminó; cuenta como transcurrido entero.
  assert.deepEqual(periodDays(PAYDAY, "2026-12-25"), { total: 30, left: -2, elapsed: 30 });
  assert.equal(periodDays(PAYDAY, "2026-11-20").elapsed, 0);
  assert.equal(periodDays(null, "2026-12-06"), null);
  assert.equal(periodDays({ starts_on: "", ends_on: "" }, "2026-12-06"), null);
  assert.equal(periodDays({ starts_on: "2026-12-10", ends_on: "2026-12-01" }, "2026-12-06"), null);
});

test("estado del mes: sin presupuesto no se opina", () => {
  assert.equal(monthStatus({ spent: 194651, planned: 0, days: periodDays(DECEMBER, "2026-12-06") }), "neutral");
  assert.equal(monthStatus({ spent: 0, planned: 0 }), "neutral");
});

test("estado del mes: pasado solo por encima de lo previsto (ni un céntimo antes)", () => {
  const days = periodDays(DECEMBER, "2026-12-31");
  assert.equal(monthStatus({ spent: 320000, planned: 320000, days }), "bien");
  assert.equal(monthStatus({ spent: 320001, planned: 320000, days }), "pasado");
  assert.equal(monthStatus({ spent: 320001, planned: 320000 }), "pasado");
});

test("estado del mes sin pagos fijos: justo a más de 25 puntos por delante del calendario", () => {
  // 30 días, 12 transcurridos (40 %): el límite está en el 65 %.
  const days = { total: 30, elapsed: 12, left: 18 };
  assert.equal(monthStatus({ spent: 194600, planned: 320000, days }), "bien"); // 60,8 %
  assert.equal(monthStatus({ spent: 208000, planned: 320000, days }), "bien"); // 65 % justo en el borde
  assert.equal(monthStatus({ spent: 208100, planned: 320000, days }), "justo");
  assert.equal(monthStatus({ spent: 290000, planned: 320000, days }), "justo"); // 90,6 %
  assert.equal(monthStatus({ spent: 0, planned: 320000, days }), "bien");
  assert.equal(monthStatus({ spent: 208100, planned: 320000, days, recurring: null }), "justo");
});

test("estado del mes: por encima del 90 % solo es justo si va por delante del calendario", () => {
  const late = { total: 30, elapsed: 24, left: 6 };
  assert.equal(monthStatus({ spent: 288000, planned: 320000, days: late }), "bien"); // 90 % exacto
  assert.equal(monthStatus({ spent: 294400, planned: 320000, days: late }), "justo"); // 92 %
  const end = { total: 30, elapsed: 29, left: 1 };
  assert.equal(monthStatus({ spent: 294400, planned: 320000, days: end }), "bien");
  assert.equal(monthStatus({ spent: 320000, planned: 320000, days: end }), "justo"); // nada para el día que queda
  // Sin fechas del periodo solo se distingue bien / pasado.
  assert.equal(monthStatus({ spent: 310000, planned: 320000, days: null }), "bien");
});

// Familia de referencia: 3.200 € de presupuesto, 1.920 € fijos y 1.280 € para lo demás.
const FIXED = [["Hipoteca", 1100], ["Guardería", 400], ["Seguro", 200], ["Luz", 120], ["Internet", 60], ["Agua", 40]];
const rec = (name, plan, paid, extra = {}) => ({ id: name, name, planned_amount: plan.toFixed(2), paid_amount: paid.toFixed(2), ...extra });
/** Los `count` primeros fijos pagados; el resto, sin apuntar. */
const fixed = (count) => FIXED.map(([name, plan], i) => rec(name, plan, i < count ? plan : 0));
const paidOf = (recurring) => recurring.reduce((sum, r) => sum + Number(r.paid_amount), 0);
/** Presupuesto de /budget/ con esos fijos y `variable` € gastados en lo demás. */
const family = (recurring, variable, planned = 3200) => ({
  actual_spent: (paidOf(recurring) + variable).toFixed(2),
  total_planned: planned.toFixed(2),
  planned: [],
  recurring,
});
const dec = (day) => "2026-12-" + String(day).padStart(2, "0");
const verdict = (budget, day) => monthSentence({ budget, period: DECEMBER, today: dec(day) }).status;

test("pagos fijos: previsto, pagado y pendiente (cerrado cuenta por lo pagado; lo de más no es fijo)", () => {
  assert.deepEqual(fixedPayments(fixed(6)), { plan: 192000, done: 192000, pending: 0 });
  assert.deepEqual(fixedPayments(fixed(1)), { plan: 192000, done: 110000, pending: 82000 });
  assert.deepEqual(fixedPayments([rec("Luz", 120, 100, { is_completed: true })]), { plan: 10000, done: 10000, pending: 0 });
  assert.deepEqual(fixedPayments([rec("Luz", 120, 150, { payment_status: "completed" })]), { plan: 15000, done: 15000, pending: 0 });
  assert.deepEqual(fixedPayments([rec("Luz", 120, 180)]), { plan: 12000, done: 12000, pending: 0 });
  assert.deepEqual(fixedPayments([{ planned_amount: "50.00", spent_amount: "20.00" }]), { plan: 5000, done: 2000, pending: 3000 });
  assert.deepEqual(fixedPayments(null), { plan: 0, done: 0, pending: 0 });
});

test("los pagos fijos de principio de mes no dan la alarma", () => {
  // Día 1: hipoteca y guardería (1.500 €) pagadas.
  assert.equal(verdict(family(fixed(2), 0), 1), "bien");
  // Día 3: cuatro fijos y una compra de 90 €.
  assert.equal(verdict(family(fixed(4), 90), 3), "bien");
  // Día 6, el caso real: todos los fijos y 26,51 € (1.946,51 € de 3.200 €).
  const real = family(fixed(6), 26.51);
  assert.equal(real.actual_spent, "1946.51");
  assert.equal(verdict(real, 6), "bien");
  assert.equal(
    plain(monthSentence({ budget: real, period: DECEMBER, today: dec(6) }).text),
    "Vais bien: lleváis 1.946 € de 3.200 € y quedan 25 días.",
  );
  assert.equal(verdict(family(fixed(6), 290), 6), "bien");
  assert.equal(verdict(family(fixed(6), 500), 10), "bien"); // 39 % de lo variable con el 32 % del mes
  for (let day = 1; day <= 10; day += 1) assert.equal(verdict(real, day), "bien", "día " + day);
});

test("justo cuando lo no fijo va deprisa de verdad", () => {
  // Día 6: 700 € de 1.280 € variables (55 %) con el 19 % del mes.
  assert.equal(verdict(family(fixed(6), 700), 6), "justo");
  assert.equal(
    plain(monthSentence({ budget: family(fixed(6), 700), period: DECEMBER, today: dec(6) }).text),
    "Vais justos: lleváis 2.620 € de 3.200 € y quedan 25 días.",
  );
  // Sin fijos en el presupuesto, la regla es la del ritmo sobre todo el gasto.
  assert.equal(verdict(family([], 2000), 6), "justo");
  assert.equal(verdict(family([], 320), 2), "bien");
});

test("justo cuando faltan pagos fijos que ya no caben", () => {
  // Día 25: solo la hipoteca pagada, 1.250 € variables y faltan 820 € de fijos.
  const late = family(fixed(1), 1250);
  assert.equal(verdict(late, 25), "justo");
  assert.equal(
    plain(monthSentence({ budget: late, period: DECEMBER, today: dec(25) }).text),
    "Vais justos: lleváis 2.350 € de 3.200 € y quedan 6 días.",
  );
  // Regla 3: 1.400 € variables; con los 820 € de fijos que faltan ya no llega (2.500 + 820 > 3.200).
  const short = family(fixed(1), 1400);
  assert.equal(verdict(short, 25), "justo");
  assert.equal(
    plain(monthSentence({ budget: short, period: DECEMBER, today: dec(25) }).text),
    "Vais justos: lleváis 2.500 € de 3.200 € y quedan 820 € de fijos por pagar.",
  );
  // Día 20: ningún fijo apuntado y 1.200 € variables (94 % de lo variable con el 65 % del mes).
  assert.equal(verdict(family(fixed(0), 1200), 20), "justo");
  // Mismo gasto variable dentro de lo que cabe y a su ritmo: bien, aunque falten fijos.
  assert.equal(verdict(family(fixed(1), 900), 25), "bien");
  // Un céntimo por encima de lo que queda para lo no fijo.
  assert.equal(monthStatus({ spent: 128001, planned: 320000, recurring: fixed(0) }), "justo");
  assert.equal(monthStatus({ spent: 128000, planned: 320000, recurring: fixed(0) }), "bien");
});

test("presupuesto solo de fijos, todos pagados el día 3: bien hasta el final", () => {
  const only = family(fixed(6), 0, 1920);
  for (let day = 3; day <= 31; day += 1) assert.equal(verdict(only, day), "bien", "día " + day);
  assert.equal(verdict(family(fixed(6), 5, 1920), 3), "pasado"); // 5 € fuera de un presupuesto sin margen
  // Fijo cerrado por menos de lo previsto: spendingHeadline baja Y y sigue cuadrando.
  const closed = [...fixed(6).slice(0, 3), rec("Luz", 120, 100, { is_completed: true }), ...fixed(6).slice(4)];
  assert.equal(verdict(family(closed, 26, 3200), 6), "bien");
});

test("importes en euros enteros con formato es-ES", () => {
  assert.equal(plain(euros(194651)), "1.947 €");
  assert.equal(plain(euros(320000)), "3.200 €");
  assert.equal(plain(euros(1234567)), "12.346 €");
  assert.equal(plain(euros(49)), "0 €");
  assert.equal(plain(euros(99950)), "1.000 €");
});

test("lo gastado se redondea hacia abajo mientras no se supere el presupuesto", () => {
  assert.equal(shownSpent(194651, 320000), 194600);
  assert.equal(shownSpent(319960, 320000), 319900); // nunca «3.200 € de 3.200 €» por céntimos
  assert.equal(shownSpent(320030, 320040), 319900);
  assert.equal(shownSpent(320000, 320000), 320000); // gastado exacto: sí es 3.200 de 3.200
  assert.equal(shownSpent(0, 320000), 0);
  const s = monthSentence({ budget: budgetOf(3199.6, 3200), period: PAYDAY, today: "2026-12-05" });
  assert.equal(plain(s.text), "Vais justos: lleváis 3.199 € de 3.200 € y quedan 18 días.");
});

test("días que quedan: singular, plural, último día y periodo vencido", () => {
  assert.equal(daysLeftText({ left: 18 }), " y quedan 18 días");
  assert.equal(daysLeftText({ left: 1 }), " y queda 1 día");
  assert.equal(daysLeftText({ left: 0 }), " y hoy acaba el mes");
  assert.equal(daysLeftText({ left: -2 }), "");
  assert.equal(daysLeftText(null), "");
});

test("la frase usa las mismas cifras que Presupuesto (spendingHeadline)", () => {
  const budget = {
    actual_spent: "1946.51",
    total_planned: "3220.00",
    planned: [{ id: 1, planned_amount: "100.00", paid_amount: "80.00", is_completed: true }],
    recurring: [],
  };
  const head = spendingHeadline(budget, [{ id: 1, amount: "5", date: "2026-12-01" }]);
  const s = monthSentence({ budget, expenses: [{ id: 1, amount: "5", date: "2026-12-01" }], period: PAYDAY, today: "2026-12-05" });
  assert.equal(head.planned, 320000); // 3220 − 20 del pago cerrado
  assert.equal(s.status, "bien");
  assert.equal(plain(s.text), "Vais bien: lleváis 1.946 € de 3.200 € y quedan 18 días.");
  assert.equal(s.lead, "Vais bien");
  assert.equal(s.note, "");
  assert.equal(s.text, s.lead + s.rest);
  assert.equal(s.percent, head.percent);
});

test("frase: justos, pasados y último día", () => {
  const at = (spent, today, period = PAYDAY) =>
    plain(monthSentence({ budget: budgetOf(spent, 3200), period, today }).text);
  assert.equal(at(2900, "2026-12-05"), "Vais justos: lleváis 2.900 € de 3.200 € y quedan 18 días.");
  assert.equal(at(3320, "2026-12-05"), "Os habéis pasado 120 € del presupuesto y quedan 18 días.");
  assert.equal(at(3320, "2026-12-22"), "Os habéis pasado 120 € del presupuesto y queda 1 día.");
  assert.equal(at(3000, "2026-12-23"), "Vais bien: lleváis 3.000 € de 3.200 € y hoy acaba el mes.");
  assert.equal(at(3000, "2026-12-26"), "Vais bien: lleváis 3.000 € de 3.200 €.");
  assert.equal(at(1000, "2026-12-06", DECEMBER), "Vais bien: lleváis 1.000 € de 3.200 € y quedan 25 días.");
  // Pasarse por céntimos nunca se lee como «0 €».
  assert.equal(at(3200.4, "2026-12-05"), "Os habéis pasado 1 € del presupuesto y quedan 18 días.");
});

test("frase neutra: sin presupuesto, /budget/ caído y familia nueva", () => {
  const expenses = [
    { id: 1, amount: "1900.01", date: "2026-12-01" },
    { id: 2, amount: "46.50", date: "2026-12-02" },
    { id: 2, amount: "46.50", date: "2026-12-02" },
  ];
  // /budget/ falló: se dice, se suma la lista y no se opina.
  const down = monthSentence({ budget: null, budgetFailed: true, expenses, period: DECEMBER, today: "2026-12-06" });
  assert.equal(down.status, "neutral");
  assert.equal(down.note, "No se ha podido cargar el presupuesto.");
  assert.equal(plain(down.rest), "Lleváis 1.947 € este mes.");
  assert.equal(plain(down.text), "No se ha podido cargar el presupuesto. Lleváis 1.947 € este mes.");
  assert.equal(down.lead, "");
  assert.equal(down.hasBudget, false);
  assert.equal(
    monthSentence({ budgetFailed: true, expenses: null, today: "2026-12-06" }).text,
    "No se ha podido cargar el presupuesto. Todavía no hay gastos este mes.",
  );
  // Hay respuesta pero nada planificado: sin aviso de fallo.
  const none = monthSentence({ budget: budgetOf(500, 0), expenses, period: DECEMBER, today: "2026-12-06" });
  assert.equal(plain(none.text), "Lleváis 500 € este mes.");
  assert.equal(none.note, "");
  // Familia nueva: nada de nada, y tampoco periodo.
  const fresh = monthSentence({ today: "2026-12-06" });
  assert.equal(fresh.status, "neutral");
  assert.equal(fresh.text, "Todavía no hay gastos este mes. Poned un presupuesto para ver cómo vais.");
  // Con presupuesto, el fallo no pinta nada (no puede darse a la vez, pero no debe mezclar).
  assert.equal(monthSentence({ budget: budgetOf(100, 3200), budgetFailed: true, today: "2026-12-06" }).note, "");
});

test("nameList: uno, dos y «y N más»", () => {
  assert.equal(nameList([]), "");
  assert.equal(nameList(["Leche"]), "Leche");
  assert.equal(nameList(["Leche", "Pan"]), "Leche y Pan");
  assert.equal(nameList(["Leche", "Pan", "Huevos"]), "Leche, Pan y 1 más");
  assert.equal(nameList(["a", "b", "c", "d", "e", "f", "g"]), "a, b y 5 más");
});

// Los productos usan la fecha real (como productBadges); las tareas, `now`.
const NOW = new Date(2026, 11, 6, 12, 0);
const at = (day, hour = 9) => new Date(2026, 11, day, hour, 0).toISOString();
const task = (id, title, remind_at, extra = {}) => ({ id, title, remind_at, state: "open", assignee: null, ...extra });
const inDays = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const product = (id, name, extra = {}) => ({ id, name, unit: "ud", stock: 1, wanted: 0, min_stock: 0, expires_on: null, ...extra });
const cafe = product(4, "Café", { rhythm: { every: 10, since: 12 } });

const FULL = {
  now: NOW,
  tasks: [
    task(1, "Sacar la basura", at(5)),
    task(2, "Pagar el comedor", at(3)),
    task(3, "Descongelar lentejas", at(6, 18)),
    task(4, "ITV", at(20)),
    task(5, "Hecha ayer", at(5), { state: "done" }),
    task(6, "Sin fecha", null),
  ],
  products: [
    product(1, "Leche", { wanted: 6, min_stock: 2, expires_on: inDays(2) }),
    product(2, "Yogures", { expires_on: inDays(-1) }),
    product(3, "Pan", { stock: 0, wanted: 2 }),
    cafe,
    product(5, "Arroz", { stock: 0, rhythm: { every: 30, since: 31 } }),
    product(6, "Sal"),
  ],
};
const MANY = {
  now: NOW,
  tasks: [task(1, "A", at(2)), task(2, "B", at(3)), task(3, "C", at(4)), task(4, "D", at(6, 18)), task(5, "E", at(6, 20))],
  products: [],
};

test("asuntos: los cinco tipos en orden de prioridad, uno por tipo", () => {
  const issues = rankIssues(FULL);
  assert.deepEqual(issues.map((i) => [i.priority, i.kind, i.section, i.count]), [
    [1, "atrasadas", "Tareas", 2],
    [2, "hoy", "Tareas", 1],
    [3, "casa", "Inventario", 2],
    [4, "lista", "Compra", 2],
    [5, "reponer", "Compra", 2],
  ]);
  assert.deepEqual(issues[0].names, ["Pagar el comedor", "Sacar la basura"]); // la más antigua primero
  assert.deepEqual(issues[2].names, ["Yogures", "Leche"]); // lo caducado antes que lo que avisa
  assert.deepEqual(issues[4].names, ["Café", "Arroz"]); // por retraso sobre su ritmo
});

test("asuntos: las hechas, las futuras y las sin fecha no cuentan; nada → lista vacía", () => {
  assert.deepEqual(rankIssues({ now: NOW, tasks: [task(4, "ITV", at(20)), task(5, "x", at(5), { state: "done" }), task(6, "y", null)], products: [product(6, "Sal")] }), []);
  assert.deepEqual(rankIssues({}), []);
  assert.deepEqual(rankIssues(), []);
  // Una tarea de hoy es de hoy, haya pasado ya su hora o no.
  assert.deepEqual(rankIssues({ now: NOW, tasks: [task(3, "Luego", at(6, 23))] }).map((i) => i.kind), ["hoy"]);
  assert.deepEqual(rankIssues({ now: NOW, tasks: [task(3, "Antes", at(6, 8))] }).map((i) => i.kind), ["hoy"]);
});

test("un producto que solo «queda poco» y ya está en la lista no sale también en casa", () => {
  const sal = product(6, "Sal", { stock: 0, min_stock: 2, wanted: 2 });
  assert.deepEqual(rankIssues({ products: [sal] }).map((i) => i.kind), ["lista"]);
  const rows = pendingRows({ products: [sal] });
  assert.deepEqual(rows.map((r) => [r.section, r.title]), [["Compra", "Comprar sal"]]);
  // Sin estar en la lista, sí avisa en casa.
  assert.deepEqual(rankIssues({ products: [{ ...sal, stock: 1, wanted: 0 }] }).map((i) => i.kind), ["casa"]);
  // Si además caduca, se queda en casa aunque esté en la lista.
  const leche = product(1, "Leche", { stock: 1, min_stock: 2, wanted: 3, expires_on: inDays(1) });
  assert.deepEqual(rankIssues({ products: [leche] }).map((i) => i.kind), ["casa", "lista"]);
  assert.deepEqual(rankIssues({ products: [{ ...leche, min_stock: 0 }] }).map((i) => i.kind), ["casa", "lista"]);
});

test("dueTasks: atrasadas y de hoy, por fecha, con `late`", () => {
  assert.deepEqual(dueTasks(FULL).map((t) => [t.id, t.late]), [[2, true], [1, true], [3, false]]);
  assert.deepEqual(dueTasks({ tasks: null }), []);
  assert.deepEqual(dueTasks(), []);
});

test("pendiente: máximo tres filas, una por destino, en orden de prioridad", () => {
  const rows = pendingRows(FULL);
  assert.equal(PENDING_LIMIT, 3);
  assert.deepEqual(rows.map((r) => [r.key, r.section, r.mode, r.tone]), [
    ["tareas", "Tareas", "check", "bad"],
    ["casa", "Inventario", "link", "bad"],
    ["lista", "Compra", "link", "info"],
  ]);
  assert.deepEqual(rows.map((r) => r.title), [
    "2 tareas atrasadas y 1 para hoy",
    "2 productos por revisar en casa",
    "2 en la lista y 2 por reponer",
  ]);
  assert.deepEqual(rows.slice(1).map((r) => r.detail), ["Yogures y Leche", "Leche, Pan y 2 más"]);
  assert.equal(new Set(rows.map((r) => r.section)).size, rows.length);
  assert.equal(rows[2].label, "2 en la lista y 2 por reponer: Leche, Pan y 2 más. Abrir Compra");
  assert.deepEqual(pendingRows(FULL, 2).map((r) => r.section), ["Tareas", "Inventario"]);
});

test("hasta tres tareas atrasadas o de hoy se marcan en Inicio: una sola fila, sin plegado", () => {
  assert.equal(CHECK_LIMIT, 3);
  const [row] = pendingRows(FULL);
  assert.equal(row.mode, "check");
  // Lo que dice el título es lo que se lista.
  assert.deepEqual(row.tasks.map((t) => [t.title, t.late]), [
    ["Pagar el comedor", true],
    ["Sacar la basura", true],
    ["Descongelar lentejas", false],
  ]);
  const one = pendingRows({ now: NOW, tasks: [task(1, "Sacar la basura", at(6, 18), { assignee: 2 })] })[0];
  assert.deepEqual([one.mode, one.title, one.tone, one.tasks.length, one.tasks[0].assignee], ["check", "1 tarea para hoy", "warn", 1, 2]);
  assert.equal(pendingRows({ now: NOW, tasks: [task(1, "A", at(5))] })[0].title, "1 tarea atrasada");
  assert.equal(pendingRows({ now: NOW, tasks: [task(1, "A", at(5)), task(2, "B", at(6, 20)), task(3, "C", at(6, 21))] })[0].title, "1 tarea atrasada y 2 para hoy");
});

test("más de tres tareas: fila resumen que lleva a Tareas y lista para desplegar, sin repetir nombres", () => {
  const rows = pendingRows(MANY);
  assert.equal(rows.length, 1);
  const [row] = rows;
  assert.deepEqual([row.mode, row.title, row.detail, row.section, row.tone], ["fold", "3 tareas atrasadas y 2 para hoy", "", "Tareas", "bad"]);
  assert.equal(row.label, "3 tareas atrasadas y 2 para hoy. Abrir Tareas");
  assert.deepEqual(row.tasks.map((t) => t.title), ["A", "B", "C", "D", "E"]); // las cinco del título
  const today = pendingRows({ now: NOW, tasks: [1, 2, 3, 4].map((i) => task(i, "T" + i, at(6, 12 + i))) })[0];
  assert.deepEqual([today.mode, today.title, today.tone], ["fold", "4 tareas para hoy", "warn"]);
  // Las tareas, sean cuantas sean, ocupan una de las tres filas.
  assert.deepEqual(pendingRows({ ...MANY, products: FULL.products }).map((r) => r.section), ["Tareas", "Inventario", "Compra"]);
});

test("sin tareas atrasadas ni de hoy no hay fila de tareas (ni plegado)", () => {
  const calm = { now: NOW, tasks: [task(4, "ITV", at(20), { assignee: 1 }), task(6, "Sin fecha", null, { assignee: 1 })], products: [] };
  assert.deepEqual(pendingRows(calm), []);
});

test("compra: recuento, sugeridos y un solo producto nombrado", () => {
  const one = (products) => pendingRows({ products })[0];
  const seven = Array.from({ length: 7 }, (_, i) => product(i + 10, "P" + i, { wanted: 1 }));
  assert.deepEqual([one(seven).title, one(seven).detail], ["7 en la lista de la compra", "P0, P1 y 5 más"]);
  assert.equal(one([...seven, cafe, product(5, "Té", { rhythm: { every: 10, since: 11 } })]).title, "7 en la lista y 2 por reponer");
  assert.deepEqual([one([product(3, "Leche", { wanted: 1 })]).title, one([product(3, "Leche", { wanted: 1 })]).detail], ["Comprar leche", ""]);
  assert.equal(one([product(3, "Leche", { wanted: 1 })]).label, "Comprar leche. Abrir Compra");
  assert.equal(one([product(3, "Coca-Cola", { wanted: 1 })]).title, "Comprar Coca-Cola");
  assert.equal(one([product(3, "Pan", { wanted: 1 }), cafe]).title, "1 en la lista y 1 por reponer");
  assert.deepEqual([one([cafe]).title, one([cafe]).key, one([cafe]).section], ["Toca reponer café", "reponer", "Compra"]);
  const two = one([cafe, product(5, "Té", { rhythm: { every: 10, since: 11 } })]);
  assert.deepEqual([two.title, two.detail], ["Toca reponer 2 productos", "Café y Té"]);
});

test("pendiente: un solo producto por revisar se nombra con su motivo", () => {
  const one = (extra) => pendingRows({ products: [product(2, "Yogures", extra)] })[0];
  assert.deepEqual([one({ expires_on: inDays(-1) }).title, one({ expires_on: inDays(-1) }).tone], ["Yogures: caducado", "bad"]);
  assert.equal(one({ expires_on: inDays(0) }).title, "Yogures: caduca hoy");
  assert.equal(one({ expires_on: inDays(1) }).title, "Yogures: caduca en 1 día");
  assert.deepEqual([one({ expires_on: inDays(3) }).title, one({ expires_on: inDays(3) }).tone], ["Yogures: caduca en 3 días", "warn"]);
  assert.equal(one({ min_stock: 2 }).title, "Yogures: queda poco");
  assert.equal(one({ min_stock: 2, expires_on: inDays(2) }).title, "Yogures: caduca en 2 días y queda poco");
  assert.equal(one({ expires_on: inDays(-1) }).detail, ""); // el título ya lo nombra
  assert.equal(one({ expires_on: inDays(-1) }).label, "Yogures: caducado. Abrir Inventario");
  // Caduca dentro de más de tres días o ya no queda: no es un asunto.
  assert.equal(one({ expires_on: inDays(4) }), undefined);
  assert.equal(one({ stock: 0, expires_on: inDays(-1) }), undefined);
});

test("pendiente y accesos no lanzan sin datos («Todo al día.»)", () => {
  assert.deepEqual(pendingRows({ tasks: [], products: [] }), []);
  assert.deepEqual(pendingRows({ tasks: null, products: null }), []);
  assert.deepEqual(pendingRows({}), []);
  assert.deepEqual(pendingRows(null), []);
  assert.deepEqual(pendingRows(), []);
  assert.deepEqual(shortcuts({ tasks: null, products: null }, null), [{ section: "Inventario", note: "" }]);
  assert.deepEqual(shortcuts(null), [{ section: "Inventario", note: "" }]);
  assert.deepEqual(shortcuts(), [{ section: "Inventario", note: "" }]);
});

test("accesos: Inventario si no tiene fila; Tareas solo con recuento; Compra nunca (está en la barra)", () => {
  assert.deepEqual(shortcuts(FULL, pendingRows(FULL)), []);
  // Familia nueva: solo Inventario, sin recuento.
  assert.deepEqual(shortcuts({ tasks: [], products: [] }, []), [{ section: "Inventario", note: "" }]);
  const calm = { now: NOW, tasks: [task(4, "ITV", at(20)), task(5, "x", at(5), { state: "done" })], products: [product(6, "Sal"), product(3, "Pan", { stock: 0, wanted: 1 })] };
  assert.deepEqual(shortcuts(calm, pendingRows(calm)), [
    { section: "Tareas", note: "1 próxima" },
    { section: "Inventario", note: "1 en casa" },
  ]);
  assert.equal(shortcuts({ tasks: [task(4, "a", null), task(9, "b", null)], products: [] }, [])[0].note, "2 próximas");
  // Con fila de Tareas o de Inventario en «Pendiente», su acceso no se repite.
  const busy = { now: NOW, tasks: [task(1, "A", at(5))], products: [product(2, "Yogures", { expires_on: inDays(-1) })] };
  assert.deepEqual(shortcuts(busy, pendingRows(busy)), []);
});
