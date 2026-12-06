import { Link } from "react-router-dom";
import { add, edit } from "./service";
import HomeIcon from "./HomeIcon";
import QuickAdd from "./QuickAdd";
import { getPayerDisplayName } from "../utils/payers";
import { whenLabel } from "./taskDates";
import {
  categoryRows,
  foldRows,
  headlineLines,
  latestExpenses,
  localToday,
  payerRows,
  spendingHeadline,
  upcomingPayments,
} from "./moneyOverview";
import { monthSentence, pendingRows, shortcuts } from "./homeStatus";
import "./money-overview.css";
import "./home-status.css";

const money = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
});
const shortDate = (value) => {
  const [y, m, d] = String(value ?? "").slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return ""; // gasto sin fecha: no se pinta nada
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

const euros = (cents) => money.format(cents / 100);
const movements = (count) => count + (count === 1 ? " movimiento" : " movimientos");

function ExpenseRow({ expense }) {
  const title = expense.description || "Gasto";
  return (
    <Row
      to={expenseDetailUrl(expense)}
      label={`Ver detalle: ${title}, ${money.format(expense.amount)}`}
      title={title}
      detail={[
        shortDate(expense.date),
        expense.payer_detail && getPayerDisplayName(expense.payer_detail),
      ]
        .filter(Boolean)
        .join(" · ")}
      end={<b className="money">{money.format(expense.amount)}</b>}
    />
  );
}

function CategoryRow({ row }) {
  return (
    <li className={"cat" + (row.over ? " over" : "") + (row.scale === "relative" ? " plain" : "")}>
      <div className="cat-line">
        <strong>{row.name}</strong>
        <span className="money">
          {euros(row.spent)}
          {row.planned > 0 && <small> de {euros(row.planned)}</small>}
        </span>
      </div>
      <div className="meter" aria-hidden="true">
        {row.share > 0 && <i style={{ width: row.share + "%" }} />}
      </div>
      {row.over && (
        <small>
          <b>Os habéis pasado {euros(row.excess)}</b>
        </small>
      )}
    </li>
  );
}

/**
 * «Dinero → Resumen». La cifra principal es la misma que la de Presupuesto
 * (`spendingHeadline`); las reglas viven en moneyOverview.js.
 */
export function MoneyOverview({ expenses, categories: available, accounts = [], budget = null }) {
  const today = localToday();
  const head = spendingHeadline(budget, expenses);
  const latest = latestExpenses(expenses, today);
  const upcoming = upcomingPayments(expenses, today);
  const payers = payerRows(expenses, today);
  const byCategory = foldRows(categoryRows(expenses, budget, available));
  const lines = headlineLines(head, upcoming.total, euros);
  return (
    <>
      <div className="hero money-hero">
        <div className="money-hero-top">
          {head.hasBudget ? (
            <h2>
              Lleváis gastado <strong>{euros(head.spent)}</strong> de {euros(head.planned)}
            </h2>
          ) : head.empty ? (
            <h2>{lines.main}</h2>
          ) : (
            <div>
              <div className="k">Gastado este mes</div>
              <h2>
                <strong>{euros(head.spent)}</strong>
              </h2>
            </div>
          )}
          <Link className="btn" to="/household?section=dinero&action=gasto">
            <HomeIcon name="plus" />
            Gasto
          </Link>
        </div>
        {head.hasBudget && (
          <div
            className={"meter big" + (lines.tone === "ok" ? "" : " " + lines.tone)}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={head.percent}
            aria-label="Presupuesto gastado"
          >
            {head.percent > 0 && <i style={{ width: head.percent + "%" }} />}
          </div>
        )}
        {!head.empty && <p>{lines.main}</p>}
        {lines.note && <p className="hint">{lines.note}</p>}
        {lines.warning && <p className="hint">{lines.warning}</p>}
      </div>
      <div className="columns">
        <Panel title="Últimos gastos">
          {latest.map((e) => (
            <ExpenseRow key={e.id} expense={e} />
          ))}
          {!latest.length && (
            <p className="empty">
              {head.empty ? "Aquí veréis lo último que se ha gastado." : "Todavía no hay gastos este mes."}
            </p>
          )}
        </Panel>
        <Panel title="Por categoría">
          {byCategory.count > 0 ? (
            <ul className="cats">
              {byCategory.top.map((row) => (
                <CategoryRow key={row.key} row={row} />
              ))}
            </ul>
          ) : (
            <p className="empty">Las categorías aparecerán al registrar un gasto.</p>
          )}
          {byCategory.rest.length > 0 && (
            <details className="more-cats">
              <summary>
                <span className="closed">Ver todas ({byCategory.count})</span>
                <span className="opened">Ver menos</span>
              </summary>
              <ul className="cats">
                {byCategory.rest.map((row) => (
                  <CategoryRow key={row.key} row={row} />
                ))}
              </ul>
            </details>
          )}
          <Link className="row tap" to="/dashboard">
            <div className="text">
              <strong>Ver evolución y gráficos</strong>
            </div>
            <HomeIcon name="chevron" />
          </Link>
        </Panel>
        {upcoming.count > 0 && (
          <Panel title="Próximos pagos">
            {upcoming.rows.map((e) => (
              <ExpenseRow key={e.id} expense={e} />
            ))}
            {upcoming.more > 0 && <p className="hint spaced">y {upcoming.more} más</p>}
          </Panel>
        )}
        {payers.length > 1 && (
          <Panel title="Quién ha pagado">
            {payers.map((payer) => (
              <Row
                key={payer.key}
                title={payer.name}
                detail={movements(payer.count)}
                end={<b className="money">{euros(payer.total)}</b>}
              />
            ))}
          </Panel>
        )}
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
      </div>
    </>
  );
}

/**
 * «Hoy»: una frase de cómo va el mes y, debajo, lo que hay que atender.
 * Las reglas (estado, prioridad de asuntos, accesos) viven en homeStatus.js.
 */
export default function HomeOverview({ data, open, run }) {
  const now = new Date();
  const month = monthSentence({
    budget: data.budget ?? null,
    budgetFailed: Boolean(data.budgetFailed),
    expenses: data.expenses ?? [],
    period: data.period ?? null,
    today: localToday(now),
  });
  const pending = pendingRows({ tasks: data.tasks, products: data.products, now });
  const links = shortcuts(data, pending);
  const name = (id) =>
    (data.members ?? []).find((m) => m.id === id)?.display_name || "Sin asignar";
  const taskRows = (tasks) =>
    tasks.map((t) => (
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
            {[name(t.assignee), t.remind_at && whenLabel(t.remind_at)].filter(Boolean).join(" · ")}
          </small>
        </div>
        {t.late && <span className="pill bad">Atrasada</span>}
      </div>
    ));
  const summary = (row) => (
    <button
      type="button"
      className="row pending-row"
      key={row.key}
      aria-label={row.label}
      onClick={() => open(row.section)}
    >
      <span className={"ico tone-" + row.tone}>
        <HomeIcon name={row.section} />
      </span>
      <span className="text">
        <strong>{row.title}</strong>
        {row.detail && <small>{row.detail}</small>}
      </span>
      <HomeIcon name="chevron" />
    </button>
  );

  return (
    <>
      <Link
        className={"month-status " + month.status}
        to="/budget"
        aria-label={month.text + " Abrir Presupuesto"}
      >
        <span className="month-status-line">
          <span className="month-status-text">
            {month.note && <span className="month-status-note">{month.note} </span>}
            {month.lead && <strong>{month.lead}</strong>}
            {month.rest}
          </span>
          <HomeIcon name="chevron" />
        </span>
        {month.hasBudget && (
          <span className={"meter" + (month.status === "pasado" ? " over" : "")} aria-hidden="true">
            <i style={{ width: month.percent + "%" }} />
          </span>
        )}
      </Link>
      <Panel title="Pendiente">
        {pending.map((row) => {
          if (row.mode === "check")
            return (
              <div className="pending-tasks" key={row.key} role="group" aria-label={row.title}>
                {taskRows(row.tasks)}
                <button type="button" className="link all-tasks" onClick={() => open(row.section)}>
                  Ver todas las tareas
                </button>
              </div>
            );
          if (row.mode === "fold")
            return (
              <div className="pending-tasks" key={row.key}>
                {summary(row)}
                <details className="fold">
                  <summary>Marcar tareas hechas</summary>
                  {taskRows(row.tasks)}
                </details>
              </div>
            );
          return summary(row);
        })}
        {!pending.length && <p className="all-clear">Todo al día.</p>}
      </Panel>
      <QuickAdd
        label="Mensaje para Nilo"
        placeholder="Apunta leche · Recuérdame mañana a las 9…"
        button="Enviar"
        maxLength={500}
        onSubmit={(message) =>
          run(async () => (await add("command", { message })).reply)
        }
      />
      {links.length > 0 && (
        <nav className="shortcuts" aria-label="Otras secciones">
          {links.map((item) => (
            <button
              type="button"
              key={item.section}
              aria-label={"Abrir " + item.section + (item.note ? ": " + item.note : "")}
              onClick={() => open(item.section)}
            >
              <HomeIcon name={item.section} />
              <span>
                {item.section}
                {item.note && <small>{item.note}</small>}
              </span>
            </button>
          ))}
        </nav>
      )}
    </>
  );
}
