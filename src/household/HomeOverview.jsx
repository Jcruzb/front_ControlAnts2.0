import { Link } from "react-router-dom";
import HomeIcon from "./HomeIcon";
import { getPayerDisplayName } from "../utils/payers";
const money = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
});
const total = (rows) =>
  money.format(
    rows.reduce((sum, row) => sum + Math.round(Number(row.amount) * 100), 0) /
      100,
  );
const locations = {
  pantry: "Despensa",
  fridge: "Nevera",
  freezer: "Congelador",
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
function Row({ title, detail, end }) {
  return (
    <div className="row">
      <div className="text">
        <strong>{title}</strong>
        <small>{detail}</small>
      </div>
      {end}
    </div>
  );
}
export function MoneyOverview({ expenses, categories: available }) {
  const categories = new Map();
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
          <div className="k">Gastos registrados este mes</div>
          <h2>{total(expenses)}</h2>
          <p>{expenses.length} movimientos</p>
        </div>
      </div>
      <div className="finance-links">
        {Object.entries({
          "/household?section=dinero&action=gasto": "Añadir gasto",
          "/expenses": "Todos los gastos",
          "/budget": "Presupuesto",
          "/incomes": "Ingresos",
          "/recurring": "Gastos fijos",
          "/financing": "Financiaciones",
          "/dashboard": "Dashboard",
          "/categories": "Categorías",
        }).map(([url, label]) => (
          <Link key={url} to={url}>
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
                title={e.description || "Gasto"}
                detail={[
                  e.date,
                  e.payer_detail && getPayerDisplayName(e.payer_detail),
                ]
                  .filter(Boolean)
                  .join(" · ")}
                end={<b>{money.format(e.amount)}</b>}
              />
            ))}
          {!expenses.length && (
            <p className="empty">Todavía no hay gastos este mes.</p>
          )}
        </Panel>
        <Panel title="Por categoría">
          {Array.from(categories, ([name, items]) => (
            <Row
              key={name}
              title={name}
              detail={items.length + " movimientos"}
              end={<b>{total(items)}</b>}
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
export default function HomeOverview({ data, open }) {
  const now = new Date(),
    tasks = data.tasks.filter((t) => t.state !== "done"),
    wanted = data.products.filter((p) => p.wanted > 0);
  const next = tasks
    .filter((t) => new Date(t.remind_at) > now)
    .sort((a, b) => new Date(a.remind_at) - new Date(b.remind_at))[0];
  const date = next ? new Date(next.remind_at) : now;
  const stats = [
    ["Compra", wanted.length, "productos pendientes", "mint"],
    ["Tareas", tasks.length, "tareas abiertas", "peach"],
    [
      "Inventario",
      data.products.filter((p) => p.stock > 0).length,
      "productos en casa",
      "sky",
    ],
    ["Dinero", total(data.expenses), "gastos del mes", "lilac"],
  ];
  return (
    <>
      <div className="hero">
        <div>
          <div className="k">
            {next
              ? "Próximo aviso · " +
                date.toLocaleTimeString("es-ES", {
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "Agenda del hogar"}
          </div>
          <h2>{next?.title || "Sin avisos programados"}</h2>
          <p>
            {next
              ? date.toLocaleDateString("es-ES", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })
              : "Puedes programar un recordatorio desde Tareas."}
          </p>
        </div>
        <div className="cal">
          <b>{date.toLocaleString("es-ES", { month: "long" }).toUpperCase()}</b>
          <span>{date.getDate()}</span>
        </div>
      </div>
      <div className="cards">
        {stats.map(([name, value, label, color]) => (
          <button className="stat" key={name} onClick={() => open(name)}>
            <span className="between">
              <span className={"ico " + color}>
                <HomeIcon name={name} />
              </span>
              {name}
            </span>
            <span className="display">{value}</span>
            <small>{label}</small>
          </button>
        ))}
      </div>
      <div className="columns">
        <Panel
          title="Tareas del hogar"
          action={
            <button className="link" onClick={() => open("Tareas")}>
              Ver tareas →
            </button>
          }
        >
          {tasks.slice(0, 4).map((t) => (
            <Row
              key={t.id}
              title={t.title}
              detail={
                data.members.find((m) => m.id === t.assignee)?.display_name ||
                "Sin asignar"
              }
              end={
                <span className="pill">
                  {t.state === "waiting"
                    ? "En espera"
                    : t.accepted_at
                      ? "Aceptada"
                      : "Pendiente"}
                </span>
              }
            />
          ))}
          {!tasks.length && <p className="empty">Todo al día.</p>}
        </Panel>
        <Panel
          title="Lista de compra"
          action={
            <button className="link" onClick={() => open("Compra")}>
              Abrir →
            </button>
          }
        >
          {wanted.slice(0, 4).map((p) => (
            <Row
              key={p.id}
              title={p.name}
              detail={locations[p.location]}
              end={<b>× {p.wanted}</b>}
            />
          ))}
          {!wanted.length && <p className="empty">La lista está vacía.</p>}
        </Panel>
      </div>
    </>
  );
}
