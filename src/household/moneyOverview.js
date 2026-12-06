// Reglas puras de «Dinero → Resumen». Sin React: se prueban en tests/moneyOverview.test.js.
import { buildMonthlyBudgetSummary } from "../utils/budgetSummary.js";
import { getPaidAmount, isMonthCompleted } from "../utils/recurringMonthStatus.js";
import { getPayerDisplayName } from "../utils/payers.js";

export const LATEST_LIMIT = 8;
export const UPCOMING_LIMIT = 5;
export const CATEGORY_LIMIT = 6;

/** Importe en céntimos enteros (se suma siempre en céntimos). */
export function toCents(value) {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? Math.round(amount * 100) : 0;
}

const sumCents = (rows) => rows.reduce((sum, row) => sum + toCents(row?.amount), 0);
const dayOf = (expense) => String(expense?.date ?? "").slice(0, 10);

/** Hoy en fecha local, «AAAA-MM-DD» (no en UTC: de madrugada cambiaría el día). */
export function localToday(now = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Quita gastos repetidos por `id` (los que no tienen id se conservan). */
export function dedupeExpenses(expenses = []) {
  const seen = new Set();
  return expenses.filter((expense) => {
    if (expense?.id == null) return true;
    if (seen.has(expense.id)) return false;
    seen.add(expense.id);
    return true;
  });
}

/** Separa lo ya ocurrido (fecha ≤ hoy) de lo que tiene fecha futura. */
export function splitByDate(expenses = [], today = localToday()) {
  const past = [];
  const upcoming = [];
  dedupeExpenses(expenses).forEach((expense) =>
    (dayOf(expense) > today ? upcoming : past).push(expense),
  );
  return { past, upcoming };
}

/** «Últimos gastos»: solo hasta hoy, del más reciente al más antiguo. */
export function latestExpenses(expenses = [], today = localToday(), limit = LATEST_LIMIT) {
  return splitByDate(expenses, today)
    .past.sort((a, b) => dayOf(b).localeCompare(dayOf(a)) || Number(b.id) - Number(a.id))
    .slice(0, limit);
}

/** «Próximos pagos»: fecha futura, del más cercano al más lejano. */
export function upcomingPayments(expenses = [], today = localToday(), limit = UPCOMING_LIMIT) {
  const all = splitByDate(expenses, today).upcoming.sort(
    (a, b) => dayOf(a).localeCompare(dayOf(b)) || Number(a.id) - Number(b.id),
  );
  return {
    rows: all.slice(0, limit),
    more: Math.max(all.length - limit, 0),
    count: all.length,
    total: sumCents(all),
  };
}

/**
 * Cifra principal, igual que el héroe de Presupuesto (Budget.jsx):
 * X = `actual_spent` de /budget/ (o `total_spent`), Y = `adjustedPlannedBudget`
 * de `buildMonthlyBudgetSummary`. Sin respuesta de /budget/, X es la suma de
 * los gastos del mes. X incluye los pagos con fecha futura, como en Presupuesto.
 */
export function spendingHeadline(budget, expenses = []) {
  const rows = dedupeExpenses(expenses);
  const summary = buildMonthlyBudgetSummary({
    plannedBudget: Number(budget?.total_planned || 0),
    plannedExpenses: budget?.planned ?? [],
    recurringPayments: budget?.recurring ?? [],
    actualSpent: budget
      ? Number(budget.actual_spent ?? budget.total_spent ?? 0)
      : sumCents(rows) / 100,
  });
  const spent = toCents(summary.actualSpent);
  const planned = toCents(summary.adjustedPlannedBudget);
  const hasBudget = planned > 0;
  return {
    spent,
    planned,
    hasBudget,
    // /budget/ no respondió: no es lo mismo que «no hay presupuesto».
    budgetMissing: !budget,
    empty: !hasBudget && spent === 0 && rows.length === 0,
    remaining: planned - spent,
    percent: hasBudget ? Math.round(summary.budgetUsagePercentage) : 0,
    over: hasBudget && summary.isOverBudget,
    count: rows.length,
  };
}

/**
 * Las dos líneas bajo la cifra principal. `fmt` convierte céntimos en texto.
 * - `main`: cómo vamos respecto al presupuesto (o los movimientos, si no lo hay).
 * - `note`: cuánto de lo gastado son pagos con fecha futura.
 * - `warning`: el presupuesto no se pudo cargar.
 * Si el presupuesto solo se supera por los pagos futuros (lo ya salido hasta hoy
 * no lo supera), se dice «os pasaréis», no «os habéis pasado».
 */
export function headlineLines(head, upcomingTotal = 0, fmt = (cents) => String(cents)) {
  const pending = Math.max(Number(upcomingTotal) || 0, 0);
  let main;
  let tone = "ok"; // color de la barra: ok, warn (os pasaréis) u over (os habéis pasado)
  if (head.hasBudget) {
    if (head.remaining >= 0) main = `Os quedan ${fmt(head.remaining)} del presupuesto`;
    else if (head.spent - pending <= head.planned) {
      main = `Con los pagos previstos os pasaréis ${fmt(-head.remaining)}`;
      tone = "warn";
    } else {
      main = `Os habéis pasado ${fmt(-head.remaining)}`;
      tone = "over";
    }
  } else if (head.empty) {
    main = "Aún no hay gastos este mes";
  } else {
    main = head.count + (head.count === 1 ? " movimiento" : " movimientos");
  }
  return {
    main,
    tone,
    note:
      pending > 0
        ? `De lo gastado, ${fmt(pending)} son pagos previstos que aún no han salido.`
        : null,
    warning: head.budgetMissing ? "No se pudo cargar el presupuesto." : null,
  };
}

const categoryId = (item) =>
  item?.category_detail?.id ??
  (item?.category && typeof item.category === "object" ? item.category.id : null) ??
  item?.category_id ??
  (typeof item?.category === "number" || /^\d+$/.test(String(item?.category ?? ""))
    ? Number(item.category)
    : null);

function categoryName(item, names) {
  const id = categoryId(item);
  return (
    item?.category_detail?.name ||
    item?.category_name ||
    (item?.category && typeof item.category === "object" ? item.category.name : null) ||
    (id != null ? names.get(String(id)) : null) ||
    (typeof item?.category === "string" && !/^\d+$/.test(item.category) ? item.category : null) ||
    "Sin categoría"
  );
}

const NO_CATEGORY = "Sin categoría";

// Una categoría sin nombre conocido (p. ej. borrada de /categories/) va siempre
// a la misma fila «Sin categoría», tenga el id que tenga.
const categoryKey = (item, names) => {
  const name = categoryName(item, names);
  if (name === NO_CATEGORY) return "none";
  const id = categoryId(item);
  return id != null ? `id:${id}` : `name:${name.toLowerCase()}`;
};

/**
 * Previsto por categoría: suma de pagos fijos y planificados del presupuesto.
 * Un pago cerrado cuenta por lo realmente pagado (igual que la cifra principal),
 * así la suma de todas las categorías coincide con el «de Y €» del héroe.
 * Devuelve Map clave → { name, planned }.
 */
export function plannedByCategory(budget, categories = []) {
  const names = new Map(categories.map((c) => [String(c.id), c.name]));
  const planned = new Map();
  [...(budget?.planned ?? []), ...(budget?.recurring ?? [])].forEach((item) => {
    const key = categoryKey(item, names);
    const amount = isMonthCompleted(item) ? getPaidAmount(item) : item?.planned_amount;
    const entry = planned.get(key) || { name: categoryName(item, names), planned: 0 };
    entry.planned += toCents(amount);
    planned.set(key, entry);
  });
  return planned;
}

const percent = (part, whole) =>
  whole > 0 ? Math.min(Math.max(Math.round((part / whole) * 100), 0), 100) : 0;

/**
 * Filas de «Por categoría»: primero las que tienen gasto, de mayor a menor;
 * después las que solo tienen previsto (0 € de Y €), así la suma de previstos
 * cuadra con la cifra principal.
 * `share` es el ancho de la barra (0–100). Con previsto (`scale: "planned"`) mide
 * lo gastado sobre lo previsto; sin previsto (`scale: "relative"`) solo compara
 * con la categoría de mayor gasto y se pinta en tono tenue.
 */
export function categoryRows(expenses = [], budget = null, categories = []) {
  const names = new Map(categories.map((c) => [String(c.id), c.name]));
  const planned = plannedByCategory(budget, categories);
  const groups = new Map();
  dedupeExpenses(expenses).forEach((expense) => {
    const key = categoryKey(expense, names);
    const group = groups.get(key) || { key, name: categoryName(expense, names), spent: 0, count: 0 };
    group.spent += toCents(expense.amount);
    group.count += 1;
    groups.set(key, group);
  });
  planned.forEach((entry, key) => {
    if (!groups.has(key) && entry.planned > 0)
      groups.set(key, { key, name: entry.name, spent: 0, count: 0 });
  });
  const rows = Array.from(groups.values());
  const largest = rows.reduce((max, group) => Math.max(max, group.spent), 0);
  return rows
    .map((group) => {
      const budgeted = planned.get(group.key)?.planned || 0;
      const hasPlan = budgeted > 0;
      return {
        ...group,
        planned: budgeted,
        scale: hasPlan ? "planned" : "relative",
        over: hasPlan && group.spent > budgeted,
        excess: hasPlan ? Math.max(group.spent - budgeted, 0) : 0,
        share: percent(group.spent, hasPlan ? budgeted : largest),
      };
    })
    .sort(
      (a, b) => b.spent - a.spent || b.planned - a.planned || a.name.localeCompare(b.name, "es"),
    );
}

/** Las primeras filas a la vista y el resto para plegar en «Ver todas (N)». */
export function foldRows(rows = [], limit = CATEGORY_LIMIT) {
  return { top: rows.slice(0, limit), rest: rows.slice(limit), count: rows.length };
}

/** «Quién ha pagado»: por persona, solo lo ya pagado (hasta hoy), de mayor a menor. */
export function payerRows(expenses = [], today = localToday()) {
  const groups = new Map();
  splitByDate(expenses, today).past.forEach((expense) => {
    const payer = expense.payer_detail;
    if (!payer) return;
    const name = getPayerDisplayName(payer);
    const key = payer.id != null ? `id:${payer.id}` : `name:${name}`;
    const group = groups.get(key) || { key, name, total: 0, count: 0 };
    group.total += toCents(expense.amount);
    group.count += 1;
    groups.set(key, group);
  });
  return Array.from(groups.values()).sort(
    (a, b) => b.total - a.total || a.name.localeCompare(b.name, "es"),
  );
}
