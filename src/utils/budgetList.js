// Lista de pagos del presupuesto: qué está pendiente, qué está pagado y qué ha
// vencido. Funciones puras; el dinero se suma en céntimos enteros y las fechas
// son cadenas AAAA-MM-DD.

const PAID_STATES = new Set(["covered", "exceeded", "completed"]);
const STATE_RANK = { pending: 0, partially_paid: 1, covered: 2, exceeded: 3, completed: 4 };
const SHORT_MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const pad = (value) => String(value).padStart(2, "0");

export const DEFAULT_PAYMENT_SORT = "payment_asc";

export function toCents(value) {
  const amount = Number(value);
  return Number.isFinite(amount) ? Math.round(amount * 100) : 0;
}

let euroFormat = null;

// «1.234,56 €», siempre con separador de miles.
export function formatEuros(cents) {
  if (!euroFormat) {
    try {
      euroFormat = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", useGrouping: "always" });
    } catch {
      euroFormat = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });
    }
  }
  return euroFormat.format((Number(cents) || 0) / 100);
}

// Importe en euros (número o texto del backend) con formato español: «85,00 €».
export function formatMoney(value) {
  return formatEuros(toCents(value));
}

// Diferencia entre lo planificado y lo pagado, en palabras.
export function formatDifference(value) {
  const cents = toCents(value);
  if (cents > 0) return `${formatEuros(cents)} menos de lo planificado`;
  if (cents < 0) return `${formatEuros(-cents)} por encima de lo planificado`;
  return "Coincide con lo planificado";
}

export function getPlannedCents(item) {
  return toCents(item?.planned_amount);
}

export function getPaidCents(item) {
  return toCents(item?.paid_amount ?? item?.spent_amount);
}

// Lo que queda por pagar. Manda el backend; sin dato, previsto menos pagado.
export function getPendingCents(item) {
  const reported = item?.pending_amount ?? item?.remaining_amount;
  if (reported != null && reported !== "") return Math.max(toCents(reported), 0);
  if (item?.is_completed === true) return 0;
  return Math.max(getPlannedCents(item) - getPaidCents(item), 0);
}

// Estado de pago de una partida o pago fijo. El del backend manda; el cálculo
// local solo cubre respuestas antiguas sin `payment_status`.
export function getPaymentState(item) {
  if (item?.payment_status) return item.payment_status;
  if (item?.is_completed === true) return "completed";

  const planned = getPlannedCents(item);
  const paid = getPaidCents(item);

  if (paid <= 0) return "pending";
  if (planned > 0 && paid === planned) return "covered";
  if (planned > 0 && paid > planned) return "exceeded";
  return "partially_paid";
}

export function getPaymentStateRank(state) {
  return STATE_RANK[state] ?? 3;
}

// Un pago a medias sigue pendiente: aún falta dinero por pagar. Un estado que
// no conocemos también: es más seguro enseñarlo que darlo por pagado.
export function isPendingState(state) {
  return !PAID_STATES.has(state);
}

function lastDayOf(year, month) {
  return new Date(year, month, 0).getDate();
}

// Fecha del periodo en la que cae un día de cobro (1-31). Un día que el mes no
// tiene (31 en abril) pasa al último día de ese mes. Sin día o sin periodo: null.
export function dueDateInWindow(dueDay, window) {
  const day = Number(dueDay);
  if (!Number.isInteger(day) || day < 1 || day > 31) return null;
  if (!window?.starts_on || !window?.ends_on) return null;

  let year = Number(window.starts_on.slice(0, 4));
  let month = Number(window.starts_on.slice(5, 7));
  const endYear = Number(window.ends_on.slice(0, 4));
  const endMonth = Number(window.ends_on.slice(5, 7));

  for (let guard = 0; guard < 14 && (year < endYear || (year === endYear && month <= endMonth)); guard += 1) {
    const iso = `${year}-${pad(month)}-${pad(Math.min(day, lastDayOf(year, month)))}`;
    if (iso >= window.starts_on && iso <= window.ends_on) return iso;
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return null;
}

// Fecha prevista de un pago: la suya si la trae; si no, su día de cobro dentro
// del periodo. `dueDays` es un mapa id -> día para pagos que no lo traen.
export function resolveDueDate(item, { window, dueDays } = {}) {
  const explicit = item?.due_date ?? item?.expected_date;
  if (typeof explicit === "string" && /^\d{4}-\d{2}-\d{2}/.test(explicit)) return explicit.slice(0, 10);
  const dueDay = item?.due_day ?? dueDays?.[item?.id];
  return dueDateInWindow(dueDay, window);
}

// «5 dic»
export function formatShortDate(iso) {
  if (typeof iso !== "string" || iso.length < 10) return "";
  const month = SHORT_MONTHS[Number(iso.slice(5, 7)) - 1];
  return month ? `${Number(iso.slice(8, 10))} ${month}` : "";
}

// Fila de la lista. `type`: "planned" | "recurring" | "variable". Un gasto
// variable es un gasto ya hecho: siempre está pagado.
export function buildPaymentRow({ key, type, item, label = "", dueDate = null }) {
  if (type === "variable") {
    const cents = toCents(item?.amount);
    return { key, type, item, label, dueDate: null, state: "paid", plannedCents: cents, paidCents: cents, pendingCents: 0 };
  }
  return {
    key, type, item, label,
    dueDate: dueDate || null,
    state: getPaymentState(item),
    plannedCents: getPlannedCents(item),
    paidCents: getPaidCents(item),
    pendingCents: getPendingCents(item),
  };
}

// "paid" | "pending" | "overdue" (pendiente con fecha anterior a hoy).
export function classifyPayment(row, today) {
  if (row.type === "variable" || !isPendingState(row.state)) return "paid";
  return row.dueDate && today && row.dueDate < today ? "overdue" : "pending";
}

const byName = (a, b) => a.label.localeCompare(b.label, "es");

function comparator(sort, byDueDate) {
  switch (sort) {
    case "amount_asc":
      return (a, b) => a.plannedCents - b.plannedCents;
    case "amount_desc":
      return (a, b) => b.plannedCents - a.plannedCents;
    case "name_asc":
      return byName;
    case "name_desc":
      return (a, b) => byName(b, a);
    case "payment_desc":
      return (a, b) => getPaymentStateRank(b.state) - getPaymentStateRank(a.state) || byName(a, b);
    default:
      return (a, b) => {
        if (byDueDate && a.dueDate !== b.dueDate) {
          if (!a.dueDate) return 1; // sin fecha, al final
          if (!b.dueDate) return -1;
          return a.dueDate < b.dueDate ? -1 : 1;
        }
        return getPaymentStateRank(a.state) - getPaymentStateRank(b.state) || byName(a, b);
      };
  }
}

function sortRows(rows, sort, byDueDate) {
  const compare = comparator(sort, byDueDate);
  // Los gastos variables van detrás y conservan su orden de llegada.
  return [...rows].sort((a, b) => {
    const aVariable = a.type === "variable";
    const bVariable = b.type === "variable";
    if (aVariable || bVariable) return Number(aVariable) - Number(bVariable);
    return compare(a, b);
  });
}

// Reparte las filas en «Pendientes» y «Pagados» con sus cuentas y totales.
// - Pendientes: por fecha ascendente (sin fecha al final) con el orden por
//   defecto; su total es lo que falta por pagar. `firstUndatedIndex` marca
//   dónde empiezan los pagos sin fecha (-1 si no hay corte que señalar).
// - Pagados: su total es todo lo pagado en las filas recibidas, también lo ya
//   abonado de los pagos a medias (`partialCents`, de `partialCount` filas),
//   para que cuadre con el gasto real del mes. `rowsCents` es solo lo de sus filas.
export function groupPayments(rows, { today, sort = DEFAULT_PAYMENT_SORT } = {}) {
  const pending = [];
  const paid = [];

  for (const row of rows || []) {
    const group = classifyPayment(row, today);
    if (group === "paid") paid.push(row);
    else pending.push({ ...row, overdue: group === "overdue" });
  }

  const pendingRows = sortRows(pending, sort, true);
  const firstUndated = sort === DEFAULT_PAYMENT_SORT ? pendingRows.findIndex((row) => !row.dueDate) : -1;
  const partial = pending.filter((row) => row.paidCents > 0);
  const partialCents = partial.reduce((sum, row) => sum + row.paidCents, 0);
  const rowsCents = paid.reduce((sum, row) => sum + row.paidCents, 0);

  return {
    pending: {
      rows: pendingRows,
      count: pending.length,
      totalCents: pending.reduce((sum, row) => sum + row.pendingCents, 0),
      overdueCount: pending.filter((row) => row.overdue).length,
      firstUndatedIndex: firstUndated > 0 ? firstUndated : -1,
    },
    paid: {
      rows: sortRows(paid, sort, false),
      count: paid.length,
      totalCents: rowsCents + partialCents,
      rowsCents,
      partialCents,
      partialCount: partial.length,
    },
  };
}

// Cuánto falta por pagar en total (partidas y pagos fijos, sin filtros).
export function summarizePending(items) {
  const list = items || [];
  const pending = list.filter((item) => isPendingState(getPaymentState(item)));
  return {
    plannedCount: list.length,
    count: pending.length,
    totalCents: pending.reduce((sum, item) => sum + getPendingCents(item), 0),
  };
}

// Línea de fecha de un pendiente: «Vence el 5 dic», «Venció el 3 dic», y en
// un pago a medias, lo que falta: «Vence el 5 dic · faltan 179,50 €».
export function pendingCaption(row) {
  const date = row?.dueDate ? `${row.overdue ? "Venció el" : "Vence el"} ${formatShortDate(row.dueDate)}` : "";
  const missing = row?.paidCents > 0 && row?.pendingCents > 0 ? `faltan ${formatEuros(row.pendingCents)}` : "";
  if (date && missing) return `${date} · ${missing}`;
  if (missing) return missing.charAt(0).toUpperCase() + missing.slice(1);
  return date;
}

// «9 pendientes · 812,30 €», «1 pagado · 40,00 €»
export function groupSummary(count, totalCents, singular, plural) {
  return `${count} ${count === 1 ? singular : plural} · ${formatEuros(totalCents)}`;
}
