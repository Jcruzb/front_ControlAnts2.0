// Periodo de presupuesto: puede empezar el día 1 o con la primera nómina.
// Funciones puras; las fechas son cadenas AAAA-MM-DD.

const SHORT_MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const pad = (value) => String(value).padStart(2, "0");

export function calendarWindow(year, month) {
  const last = new Date(year, month, 0).getDate();
  return {
    year, month,
    starts_on: `${year}-${pad(month)}-01`,
    ends_on: `${year}-${pad(month)}-${pad(last)}`,
    by_payday: false,
    estimated: false,
  };
}

export function shiftDate(iso, days) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(year, month - 1, day + days);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const isInWindow = (window, iso) => iso >= window.starts_on && iso <= window.ends_on;

// Fecha que se propone al apuntar algo en ese periodo.
export function defaultDateIn(window, today) {
  if (isInWindow(window, today)) return today;
  return today > window.ends_on ? window.ends_on : window.starts_on;
}

// Límites del selector de fecha. Una nómina puede llegar unos días antes del inicio
// previsto: es precisamente la que abre el periodo.
export function dateBounds(window, { payroll = false } = {}) {
  const early = payroll && window.by_payday;
  return { min: early ? shiftDate(window.starts_on, -15) : window.starts_on, max: window.ends_on };
}

const short = (iso) => `${Number(iso.slice(8))} ${SHORT_MONTHS[Number(iso.slice(5, 7)) - 1]}`;

// «24 dic – 23 ene». Vacío si el periodo es el mes natural: no hay nada que aclarar.
export function rangeLabel(window) {
  if (!window?.by_payday) return "";
  return `${short(window.starts_on)} – ${short(window.ends_on)}`;
}
