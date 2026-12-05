import { Link } from "react-router-dom";
import { add, edit } from "./service";
import HomeIcon from "./HomeIcon";
import QuickAdd from "./QuickAdd";
import { getPayerDisplayName } from "../utils/payers";
import { productBadges } from "./products";
import { agendaGroup, whenLabel } from "./taskDates";

const money = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
});
const total = (rows) =>
  money.format(
    rows.reduce((sum, row) => sum + Math.round(Number(row.amount) * 100), 0) /
      100,
  );
const shortDate = (value) => {
  const [y, m, d] = String(value).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
  });
};

function Panel({ title, action, children }) {
  return (
    <article className="panel">
      <div className="between">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </article>
  );
}
function Row({ title, detail, end, to, label }) {
  const body = (
    <>
      <div className="text">
        <strong>{title}</strong>
        {detail && <small>{detail}</small>}
      </div>
      {end}
    </>
  );
  if (!to) return <div className="row">{body}</div>;
  return (
    <Link className="row tap" to={to} aria-label={label}>
      {body}
      <HomeIcon name="chevron" />
    </Link>
  );
}

/** Enlace al detalle de un gasto en su mes (la página de Gastos lo abre). */
export const expenseDetailUrl = (expense) =>
  `/expenses?gasto=${encodeURIComponent(expense.id)}&mes=${expense.period || String(expense.date).slice(0, 7)}`;

const moneyLinks = [
  ["Gastos", "/household?section=dinero&action=gasto", "Añadir gasto"],
  ["Gastos", "/expenses", "Todos los gastos"],
  ["Presupuesto", "/budget", "Presupuesto"],
  ["Ingresos", "/incomes", "Ingresos"],
  ["Gastos fijos", "/recurring", "Gastos fijos"],
  ["Financiaciones", "/financing", "Financiaciones"],
  ["Dashboard", "/dashboard", "Dashboard"],
  ["Categorías", "/categories", "Categorías"],
];

export function MoneyOverview({ expenses, categories: available, accounts = [] }) {
  const categories = new Map();
  // Pozo común: solo se informa de lo que ha pagado cada uno, sin deudas.
  const payers = new Map();
  expenses.forEach((e) => {
    if (!e.payer_detail) return;
    const name = getPayerDisplayName(e.payer_detail);
    payers.set(name, [...(payers.get(name) || []), e]);
  });
  expenses.forEach((e) => {
    const name =
      e.category_detail?.name ||
      e.category_name ||
      available.find((c) => c.id === e.category)?.name ||
      "Sin categoría";
    categories.set(name, [...(categories.get(name) || []), e]);
  });
  return (
    <>
      <div className="hero">
        <div>
          <div className="k">Gastado este mes</div>
          <h2>{total(expenses)}</h2>
          <p>
            {expenses.length} {expenses.length === 1 ? "movimiento" : "movimientos"}
          </p>
        </div>
        <Link className="btn" to="/household?section=dinero&action=gasto">
          <HomeIcon name="plus" />
          Gasto
        </Link>
      </div>
      <div className="finance-links">
        {moneyLinks.slice(1).map(([icon, url, label]) => (
          <Link key={url} to={url}>
            <HomeIcon name={icon} />
            {label}
          </Link>
        ))}
      </div>
      <div className="columns">
        <Panel title="Últimos gastos">
          {[...expenses]
            .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
            .slice(0, 8)
            .map((e) => (
              <Row
                key={e.id}
                to={expenseDetailUrl(e)}
                label={`Ver detalle: ${e.description || "Gasto"}, ${money.format(e.amount)}`}
                title={e.description || "Gasto"}
                detail={[
                  shortDate(e.date),
                  e.payer_detail && getPayerDisplayName(e.payer_detail),
                ]
                  .filter(Boolean)
                  .join(" · ")}
                end={<b className="money">{money.format(e.amount)}</b>}
              />
            ))}
          {!expenses.length && (
            <p className="empty">Todavía no hay gastos este mes.</p>
          )}
        </Panel>
        {accounts.length > 0 && (
          <Panel title="Cuentas">
            {accounts.map((account) => (
              <Row
                key={account.id}
                title={account.name}
                detail={account.owner_name || "Común"}
                end={<b className="money">{money.format(account.balance)}</b>}
              />
            ))}
          </Panel>
        )}
        {payers.size > 1 && (
          <Panel title="Quién ha pagado">
            {Array.from(payers, ([name, items]) => (
              <Row
                key={name}
                title={name}
                detail={items.length + (items.length === 1 ? " movimiento" : " movimientos")}
                end={<b className="money">{total(items)}</b>}
              />
            ))}
          </Panel>
        )}
        <Panel title="Por categoría">
          {Array.from(categories, ([name, items]) => (
            <Row
              key={name}
              title={name}
              detail={items.length + (items.length === 1 ? " movimiento" : " movimientos")}
              end={<b className="money">{total(items)}</b>}
            />
          ))}
          {!expenses.length && (
            <p className="empty">
              Las categorías aparecerán al registrar un gasto.
            </p>
          )}
        </Panel>
      </div>
    </>
  );
}

/** «Hoy»: lo que toca hacer, lo que falta en casa y cómo va el mes. */
export default function HomeOverview({ data, open, user, run }) {
  const tasks = data.tasks.filter((t) => t.state !== "done");
  const wanted = data.products.filter((p) => p.wanted > 0);
  const due = tasks
    .filter((t) => ["Atrasadas", "Hoy"].includes(agendaGroup(t)))
    .sort((a, b) => a.remind_at.localeCompare(b.remind_at));
  const mine = tasks.filter(
    (t) => t.assignee === user?.id && !due.includes(t),
  );
  const today = [...due, ...mine].slice(0, 6);
  const attention = data.products
    .map((p) => [p, productBadges(p)])
    .filter(([, badges]) => badges.length)
    .slice(0, 5);
  const stats = [
    ["Compra", wanted.length, "por comprar", "mint"],
    ["Tareas", tasks.length, "pendientes", "peach"],
    ["Inventario", data.products.filter((p) => p.stock > 0).length, "en casa", "sky"],
    ["Dinero", total(data.expenses), "este mes", "lilac"],
  ];
  const name = (id) =>
    data.members.find((m) => m.id === id)?.display_name || "Sin asignar";

  return (
    <>
      <QuickAdd
        label="Mensaje para Nilo"
        placeholder="Apunta leche · Recuérdame mañana a las 9…"
        button="Enviar"
        maxLength={500}
        onSubmit={(message) =>
          run(async () => (await add("command", { message })).reply)
        }
      />
      <div className="cards">
        {stats.map(([section, value, label, color]) => (
          <button className="stat" key={section} onClick={() => open(section)}>
            <span className="between">
              <span className={"ico " + color}>
                <HomeIcon name={section} />
              </span>
              {section}
            </span>
            <span className="display">{value}</span>
            <small>{label}</small>
          </button>
        ))}
      </div>
      <div className="columns">
        <Panel
          title="Para hoy"
          action={
            <button className="link" onClick={() => open("Tareas")}>
              Todas
            </button>
          }
        >
          {today.map((t) => (
            <div className="row" key={t.id}>
              <button
                type="button"
                className="check"
                aria-pressed="false"
                aria-label={"Marcar como hecha: " + t.title}
                onClick={() => run(() => edit("tasks", t.id, { state: "done" }), "Hecha")}
              >
                <i>
                  <HomeIcon name="tick" />
                </i>
              </button>
              <div className="text">
                <strong>{t.title}</strong>
                <small>
                  {[name(t.assignee), t.remind_at && whenLabel(t.remind_at)]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </div>
              {agendaGroup(t) === "Atrasadas" && <span className="pill bad">Atrasada</span>}
            </div>
          ))}
          {!today.length && <p className="empty">Nada pendiente para hoy.</p>}
        </Panel>
        <Panel
          title="Lista de la compra"
          action={
            <button className="link" onClick={() => open("Compra")}>
              Abrir
            </button>
          }
        >
          {wanted.slice(0, 6).map((p) => (
            <Row key={p.id} title={p.name} end={<span className="pill">× {p.wanted}</span>} />
          ))}
          {wanted.length > 6 && (
            <p className="hint spaced">y {wanted.length - 6} más</p>
          )}
          {!wanted.length && <p className="empty">La lista está vacía.</p>}
        </Panel>
      </div>
      {attention.length > 0 && (
        <Panel
          title="Revisar en casa"
          action={
            <button className="link" onClick={() => open("Inventario")}>
              Inventario
            </button>
          }
        >
          {attention.map(([p, badges]) => (
            <Row
              key={p.id}
              title={p.name}
              detail={p.stock + " " + p.unit}
              end={badges.map(([tone, text]) => (
                <span key={text} className={"pill " + tone}>
                  {text}
                </span>
              ))}
            />
          ))}
        </Panel>
      )}
    </>
  );
}
