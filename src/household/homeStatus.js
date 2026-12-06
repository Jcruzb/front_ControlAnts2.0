// Reglas puras de «Inicio»: la frase de cómo va el mes y los asuntos pendientes.
// Sin React: se prueban en tests/homeStatus.test.js.
import { spendingHeadline, toCents } from "./moneyOverview.js";
import { productBadges, suggestions } from "./products.js";
import { agendaGroup } from "./taskDates.js";
import { getPaidAmount, isMonthCompleted } from "../utils/recurringMonthStatus.js";

/** Como mucho, tres filas en «Pendiente». */
export const PENDING_LIMIT = 3;
/** Hasta este número de tareas atrasadas o de hoy se pintan una a una, marcables. */
export const CHECK_LIMIT = 3;
/** Puntos (sobre 1) que el gasto puede ir por delante del calendario sin avisar. */
export const PACE_MARGIN = 0.25;
/** A partir de esta parte del presupuesto gastada, ir por delante ya es ir justos. */
export const NEAR_LIMIT = 0.9;

const DAY_MS = 86400000;
const toDay = (iso) => {
  const [year, month, day] = String(iso ?? "").slice(0, 10).split("-").map(Number);
  return year && month && day ? Date.UTC(year, month - 1, day) : NaN;
};
const diffDays = (from, to) => Math.round((toDay(to) - toDay(from)) / DAY_MS);

/**
 * Días del periodo (mes natural o de nómina a nómina; fechas AAAA-MM-DD).
 * - `total`: días que dura, con el primero y el último.
 * - `elapsed`: días ya empezados, contando hoy (lo de hoy ya está gastado).
 * - `left`: días que quedan después de hoy; 0 el último día y negativo si el
 *   periodo ya debería haber terminado (nómina que se retrasa).
 * Devuelve null si faltan las fechas.
 */
export function periodDays(period, today) {
  const total = diffDays(period?.starts_on, period?.ends_on) + 1;
  const left = diffDays(today, period?.ends_on);
  if (!Number.isFinite(total) || !Number.isFinite(left) || total <= 0) return null;
  return { total, left, elapsed: Math.min(Math.max(total - left, 0), total) };
}

/**
 * Pagos fijos del mes, en céntimos (`recurring` de /budget/):
 * - `plan`: lo que cuentan en el presupuesto (un pago cerrado, por lo pagado).
 * - `done`: lo ya pagado, sin pasar de lo previsto (lo de más es gasto no fijo).
 * - `pending`: lo que falta por pagar.
 */
export function fixedPayments(recurring) {
  let plan = 0;
  let done = 0;
  (Array.isArray(recurring) ? recurring : []).forEach((item) => {
    const paid = toCents(getPaidAmount(item));
    const planned = toCents(item?.planned_amount);
    const closed = isMonthCompleted(item);
    plan += closed ? paid : planned;
    done += closed ? paid : Math.min(paid, planned);
  });
  return { plan, done, pending: plan - done };
}

/**
 * Cómo va el mes: "neutral" | "bien" | "justo" | "pasado".
 * `spent` (X) y `planned` (Y) en céntimos, los de `spendingHeadline`; `days` de
 * `periodDays`; `recurring` son los pagos fijos de /budget/.
 *
 * Los pagos fijos (hipoteca, recibos) salen cuando toca, casi todos al empezar
 * el mes: no dicen nada del ritmo. Por eso el ritmo se mide solo sobre lo no fijo:
 *   V = Y − fijos previstos (presupuesto para lo no fijo)
 *   v = X − fijos ya pagados (gasto no fijo)
 *
 * 1. Sin presupuesto (Y ≤ 0) no se opina: "neutral".
 * 2. X > Y: "pasado".
 * 3. v > V: "justo". Es lo mismo que X + fijos por pagar > Y: aún no os habéis
 *    pasado, pero con lo que falta por pagar no llega.
 * 4. Sin fechas del periodo, o sin presupuesto para lo no fijo (V ≤ 0): "bien".
 * 5. Se compara v / V con la parte del periodo transcurrida (t). Es "justo" si
 *    va más de 25 puntos por delante, o si pasa del 90 % yendo aún por delante
 *    (el 92 % gastado con el 95 % del mes hecho no es ir justos). Si no, "bien".
 */
export function monthStatus({ spent, planned, days = null, recurring = [] }) {
  if (!(planned > 0)) return "neutral";
  if (spent > planned) return "pasado";
  const fixed = fixedPayments(recurring);
  const room = planned - fixed.plan;
  const used = spent - fixed.done;
  if (used > room) return "justo";
  if (!days || room <= 0) return "bien";
  const elapsed = days.elapsed / days.total;
  const limit = Math.max(elapsed, Math.min(elapsed + PACE_MARGIN, NEAR_LIMIT));
  return used / room > limit ? "justo" : "bien";
}

const wholeEuros = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
  // es-ES no separa los miles en cifras de cuatro dígitos salvo que se pida.
  useGrouping: "always",
});
/** Céntimos → euros enteros con formato es-ES («1.947 €»). */
export const euros = (cents) => wholeEuros.format(Math.round(cents / 100));

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

/** « y quedan 18 días», « y queda 1 día», « y hoy acaba el mes» o nada. */
export function daysLeftText(days) {
  if (!days || days.left < 0) return "";
  if (days.left === 0) return " y hoy acaba el mes";
  return days.left === 1 ? " y queda 1 día" : ` y quedan ${days.left} días`;
}

/**
 * Lo gastado, en euros enteros, para decirlo junto a lo previsto. Mientras no
 * se supere el presupuesto se redondea hacia abajo y nunca iguala a lo previsto
 * por céntimos («3.199 € de 3.200 €», no «3.200 € de 3.200 €»).
 */
export function shownSpent(spent, planned) {
  if (spent >= planned) return Math.round(spent / 100) * 100;
  return Math.min(Math.floor(spent / 100), Math.round(planned / 100) - 1) * 100;
}

/**
 * La frase de estado de Inicio. Las cifras son las de Presupuesto
 * (`spendingHeadline`); aquí solo se decide el tono y se redacta.
 * `budgetFailed`: /budget/ no respondió (no es lo mismo que no tener presupuesto).
 * Devuelve `{ status, note, lead, rest, text, percent, hasBudget }`: `note` es un
 * aviso previo, `lead` la parte que lleva el estado («Vais bien») y `text` todo.
 */
export function monthSentence({ budget = null, expenses = [], period = null, today, budgetFailed = false }) {
  const head = spendingHeadline(budget, expenses ?? []);
  const days = periodDays(period, today);
  const recurring = budget?.recurring ?? [];
  const status = monthStatus({ spent: head.spent, planned: head.planned, days, recurring });
  const left = daysLeftText(days);
  let note = "";
  let lead = "";
  let rest;
  if (status === "neutral") {
    const spent = head.spent > 0 ? `Lleváis ${euros(head.spent)} este mes.` : "Todavía no hay gastos este mes.";
    if (budgetFailed) note = "No se ha podido cargar el presupuesto.";
    rest = budgetFailed || head.spent > 0 ? spent : `${spent} Poned un presupuesto para ver cómo vais.`;
  } else if (status === "pasado") {
    // Hacia arriba: pasarse por céntimos no puede leerse como «0 €».
    const excess = Math.ceil((head.spent - head.planned) / 100) * 100;
    lead = `Os habéis pasado ${euros(excess)}`;
    rest = ` del presupuesto${left}.`;
  } else {
    const figures = `lleváis ${euros(shownSpent(head.spent, head.planned))} de ${euros(head.planned)}`;
    const pending = fixedPayments(recurring).pending;
    lead = status === "justo" ? "Vais justos" : "Vais bien";
    // Regla 3: lo que falta por pagar de fijos ya no cabe en lo que queda.
    rest =
      status === "justo" && head.spent + pending > head.planned
        ? `: ${figures} y quedan ${euros(Math.ceil(pending / 100) * 100)} de fijos por pagar.`
        : `: ${figures}${left}.`;
  }
  return {
    status,
    note,
    lead,
    rest,
    text: (note ? note + " " : "") + lead + rest,
    percent: head.percent,
    hasBudget: head.hasBudget,
  };
}

/** «Ana», «Ana y Luis», «Ana, Luis y 3 más». */
export function nameList(names, limit = 2) {
  if (names.length <= limit)
    return names.length > 1 ? `${names.slice(0, -1).join(", ")} y ${names.at(-1)}` : names.join("");
  return `${names.slice(0, limit).join(", ")} y ${names.length - limit} más`;
}

const lowerFirst = (text) => text.charAt(0).toLowerCase() + text.slice(1);
/** «Leche» → «leche» para decir «Comprar leche»; «Coca-Cola» e «ITV» se quedan igual. */
const inSentence = (name) => (/\p{Lu}/u.test(name.slice(1)) ? name : lowerFirst(name));
const byDate = (a, b) => String(a.remind_at).localeCompare(String(b.remind_at));
const list = (value) => (Array.isArray(value) ? value : []);

/** Tareas atrasadas y de hoy, de la más antigua a la más reciente, con `late`. */
export function dueTasks({ tasks, now = new Date() } = {}) {
  return list(tasks)
    .filter((task) => task.state !== "done")
    .map((task) => [task, agendaGroup(task, now)])
    .filter(([, group]) => group === "Atrasadas" || group === "Hoy")
    .map(([task, group]) => ({ ...task, late: group === "Atrasadas" }))
    .sort(byDate);
}

/**
 * Asuntos por atender, del más al menos urgente (uno por tipo, agrupado):
 *   1 `atrasadas` — tareas con la fecha pasada            → Tareas
 *   2 `hoy`       — tareas de hoy                          → Tareas
 *   3 `casa`      — caducan pronto o queda poco            → Inventario
 *   4 `lista`     — productos en la lista de la compra     → Compra
 *   5 `reponer`   — toca reponer según el ritmo de compra  → Compra
 * Un producto que solo avisa de «queda poco» y ya está en la lista no es un
 * asunto de casa: ya se va a comprar, y saldría dos veces.
 * Cada asunto: `{ kind, priority, section, count, names }`.
 */
export function rankIssues({ tasks, products, now = new Date() } = {}) {
  const items = list(products);
  const due = dueTasks({ tasks, now });
  const late = due.filter((task) => task.late);
  const today = due.filter((task) => !task.late);
  // Lo mismo que marca Inventario; primero lo caducado o que caduca hoy.
  const flagged = items
    .map((product) => ({ product, badges: productBadges(product) }))
    .filter((row) => row.badges.length)
    .filter(
      (row) => !(row.product.wanted > 0 && row.badges.every(([, text]) => text === "Queda poco")),
    );
  const urgent = (row) => row.badges.some(([tone]) => tone === "bad");
  const home = [...flagged.filter(urgent), ...flagged.filter((row) => !urgent(row))];
  const wanted = items.filter((product) => product.wanted > 0);
  const restock = suggestions(items).map((row) => row.product);
  return [
    { kind: "atrasadas", section: "Tareas", names: late.map((t) => t.title), tasks: late },
    { kind: "hoy", section: "Tareas", names: today.map((t) => t.title), tasks: today },
    {
      kind: "casa",
      section: "Inventario",
      names: home.map((row) => row.product.name),
      // Para nombrar el motivo cuando solo hay un producto: «caducado», «queda poco».
      reason: home[0] ? nameList(home[0].badges.map(([, text]) => lowerFirst(text))) : "",
      urgent: home.some(urgent),
    },
    { kind: "lista", section: "Compra", names: wanted.map((p) => p.name) },
    { kind: "reponer", section: "Compra", names: restock.map((p) => p.name) },
  ]
    .map((issue, index) => ({ ...issue, priority: index + 1, count: issue.names.length }))
    .filter((issue) => issue.count > 0);
}

const link = (row) => ({
  ...row,
  mode: "link",
  label: `${row.title}${row.detail ? ": " + row.detail : ""}. Abrir ${row.section}`,
});

// Fila de Tareas. Hasta tres, se marcan aquí mismo; si son más, un resumen que
// lleva a Tareas y la lista plegada (el resumen no repite los nombres).
function taskRow(issues) {
  const late = issues.find((issue) => issue.kind === "atrasadas");
  const today = issues.find((issue) => issue.kind === "hoy");
  const tasks = [...(late?.tasks ?? []), ...(today?.tasks ?? [])];
  if (!tasks.length) return null;
  const base = { key: "tareas", section: "Tareas", tone: late ? "bad" : "warn", tasks };
  const title = late
    ? plural(late.count, "tarea atrasada", "tareas atrasadas") + (today ? ` y ${today.count} para hoy` : "")
    : plural(today.count, "tarea para hoy", "tareas para hoy");
  if (tasks.length <= CHECK_LIMIT) return { ...base, mode: "check", title, detail: "", label: title };
  return { ...link({ ...base, title, detail: "" }), mode: "fold" };
}

function homeRow(issue) {
  if (!issue) return null;
  const one = issue.count === 1;
  return link({
    key: "casa",
    section: "Inventario",
    tone: issue.urgent ? "bad" : "warn",
    title: one ? `${issue.names[0]}: ${issue.reason}` : `${issue.count} productos por revisar en casa`,
    // Si el título ya nombra el único producto, no se repite debajo.
    detail: one ? "" : nameList(issue.names),
  });
}

function shoppingRow(wanted, restock) {
  if (!wanted && !restock) return null;
  const base = { key: wanted ? "lista" : "reponer", section: "Compra", tone: "info" };
  if (wanted && restock)
    return link({
      ...base,
      title: `${wanted.count} en la lista y ${restock.count} por reponer`,
      detail: nameList([...wanted.names, ...restock.names]),
    });
  const issue = wanted || restock;
  if (issue.count === 1)
    return link({ ...base, title: `${wanted ? "Comprar" : "Toca reponer"} ${inSentence(issue.names[0])}`, detail: "" });
  return link({
    ...base,
    title: wanted ? `${wanted.count} en la lista de la compra` : `Toca reponer ${restock.count} productos`,
    detail: nameList(issue.names),
  });
}

/**
 * Filas de «Pendiente»: como mucho tres, en el orden de `rankIssues`.
 * Los asuntos que llevan al mismo sitio comparten fila (atrasadas + hoy,
 * lista + reponer) para que ningún destino salga dos veces.
 * Cada fila: `{ key, section, mode, tone, title, detail, label }`; `mode` es
 * "link" (lleva a la sección), "check" (tareas marcables aquí, en `tasks`) o
 * "fold" (resumen que lleva a Tareas, con `tasks` para desplegar).
 */
export function pendingRows(input, limit = PENDING_LIMIT) {
  const issues = rankIssues(input ?? {});
  const of = (kind) => issues.find((issue) => issue.kind === kind);
  return [taskRow(issues), homeRow(of("casa")), shoppingRow(of("lista"), of("reponer"))]
    .filter(Boolean)
    .slice(0, limit);
}

/**
 * Accesos compactos: solo lo que no está ya en una fila de «Pendiente» y aporta
 * algo que la barra inferior no da. Inventario (no tiene pestaña) sale siempre;
 * Tareas, solo con su recuento. Nunca un cero.
 */
export function shortcuts(input, rows = []) {
  const taken = new Set(list(rows).map((row) => row.section));
  const open = list(input?.tasks).filter((task) => task.state !== "done").length;
  const stocked = list(input?.products).filter((product) => product.stock > 0).length;
  return [
    open > 0 && { section: "Tareas", note: plural(open, "próxima", "próximas") },
    { section: "Inventario", note: stocked > 0 ? `${stocked} en casa` : "" },
  ].filter((item) => item && !taken.has(item.section));
}
