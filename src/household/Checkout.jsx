import { useEffect, useState } from "react";
import api, {
  getApiErrorMessage,
  unwrapCollectionResponse,
} from "../services/api";
import { getCategories } from "../services/categories";
import { add } from "./service";

function localDate() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

/**
 * Cierre de la compra. Por defecto muestra su propia lista con casillas;
 * si recibe `quantities` (lo marcado en la lista) solo pide los datos del gasto.
 */
export default function Checkout({
  products,
  scope,
  run,
  members = [],
  user,
  quantities: given,
  embedded = false,
  onDone,
  onCancel,
}) {
  const storageKey = "controlants.checkout." + scope;
  const [pending, setPending] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(storageKey));
    } catch {
      return null;
    }
  });
  const [mode, setMode] = useState("none");
  const [date, setDate] = useState(localDate);
  const [options, setOptions] = useState(null);
  const lookup = mode + date;
  const choices = options?.lookup === lookup ? options.rows : [];
  const choiceError = options?.lookup === lookup ? options.error : "";
  const [own, setQuantities] = useState({});
  const quantities = given ?? own;
  const [formError, setFormError] = useState("");
  const wanted = products.filter((p) => p.wanted > 0);
  useEffect(() => {
    let active = true;
    if (mode === "none" || !date) return;
    const [year, month] = date.split("-");
    const load =
      mode === "new"
        ? getCategories()
        : api
            .get("/expenses/", { params: { year, month } })
            .then(unwrapCollectionResponse);
    load
      .then((rows) => {
        if (active) setOptions({ lookup, rows });
      })
      .catch((err) => {
        if (active)
          setOptions({ lookup, rows: [], error: getApiErrorMessage(err) });
      });
    return () => {
      active = false;
    };
  }, [date, mode, lookup]);

  function clearDraft() {
    sessionStorage.removeItem(storageKey);
    setPending(null);
  }
  async function confirm() {
    await run(async () => {
      try {
        await add("checkout", pending.body);
      } catch (err) {
        if ([400, 404, 409].includes(err.response?.status)) clearDraft();
        throw err;
      }
      clearDraft();
      setQuantities({});
      onDone?.();
    }, "Compra confirmada");
  }
  function review(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const lines = wanted
      .map((p) => ({
        product: p.id,
        version: p.version,
        quantity: Number(quantities[p.id] || 0),
      }))
      .filter((l) => l.quantity > 0);
    if (!lines.length) {
      setFormError("Indicad cuánto habéis comprado de al menos un producto.");
      return;
    }
    const body = { key: crypto.randomUUID(), lines };
    let label = "Solo inventario";
    if (mode === "existing") {
      body.existing_expense = Number(data.choice);
      label =
        "Vincular al gasto " +
        choices.find((e) => e.id === body.existing_expense)?.description +
        " (#" +
        data.choice +
        ")";
    }
    if (mode === "new") {
      body.new_expense = {
        category: Number(data.choice),
        amount: data.amount,
        date,
        description: data.description,
        ...(data.payer ? { payer: Number(data.payer) } : {}),
      };
      label =
        "Crear gasto de " +
        data.amount +
        " € · " +
        data.description +
        (data.payer
          ? " · Pagó " +
            members.find((m) => m.id === Number(data.payer))?.display_name
          : "");
    }
    const draft = {
      body,
      label,
      rows: lines.map((l) => {
        const p = products.find((row) => row.id === l.product);
        return p.name + " · " + l.quantity + " " + p.unit;
      }),
    };
    sessionStorage.setItem(storageKey, JSON.stringify(draft));
    setPending(draft);
    setFormError("");
  }
  if (pending)
    return (
      <article>
        <h2>Revisar compra</h2>
        <ul>
          {pending.rows.map((v, i) => (
            <li key={i}>{v}</li>
          ))}
        </ul>
        <p>{pending.label}</p>
        <div className="home-actions">
          <button className="btn" onClick={confirm}>
            Confirmar compra
          </button>
          <button className="ghost" onClick={clearDraft}>
            Volver a la lista
          </button>
        </div>
      </article>
    );
  if (!wanted.length || (embedded && !given)) return null;
  return (
    <article>
      <div className="between">
        <h2>Terminar compra</h2>
        {onCancel && (
          <button type="button" className="link" onClick={onCancel}>
            Seguir comprando
          </button>
        )}
      </div>
      <p>
        {given
          ? "Lo marcado pasará al inventario y saldrá de la lista."
          : "Marcad los productos que lleváis y ajustad las unidades."}
      </p>
      <form onSubmit={review}>
        {!given && wanted.map((p) => (
          <div className="cart-line" key={p.id}>
            <label className="cart-pick">
              <input
                type="checkbox"
                checked={Number(quantities[p.id]) > 0}
                onChange={(e) =>
                  setQuantities({
                    ...quantities,
                    [p.id]: e.target.checked ? p.wanted : 0,
                  })
                }
              />
              {p.name} · {p.wanted} en la lista
            </label>
            <label>
              <span className="sr-only">
                {p.name} · {p.unit} compradas
              </span>
              <input
                type="number"
                min="0"
                max="1000000"
                value={quantities[p.id] ?? ""}
                placeholder="0"
                onChange={(e) =>
                  setQuantities({ ...quantities, [p.id]: e.target.value })
                }
              />
            </label>
          </div>
        ))}
        <div className="home-form">
          <label>
            Gasto
            <select
              aria-label="Gasto"
              value={mode}
              onChange={(e) => setMode(e.target.value)}
            >
              <option value="none">Solo actualizar inventario</option>
              <option value="existing">Vincular gasto existente</option>
              <option value="new">Crear gasto</option>
            </select>
          </label>
          {mode !== "none" && (
            <>
              <label>
                {mode === "new"
                  ? "Fecha del gasto"
                  : "Buscar gastos del mes de"}
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
              <label>
                {mode === "new" ? "Categoría" : "Gasto existente"}
                <select
                  aria-label={mode === "new" ? "Categoría" : "Gasto existente"}
                  name="choice"
                  key={mode + date}
                  required
                  defaultValue=""
                >
                  <option value="">Seleccionar</option>
                  {choices.map((c) => (
                    <option key={c.id} value={c.id}>
                      {mode === "new"
                        ? c.name
                        : c.date +
                          " · " +
                          c.description +
                          " · " +
                          c.amount +
                          " €"}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {mode === "new" && (
            <>
              <label>
                Total del ticket (€)
                <input
                  name="amount"
                  type="number"
                  min=".01"
                  step=".01"
                  required
                />
              </label>
              {members.length > 0 && (
                <label>
                  Quién pagó
                  <select name="payer" defaultValue={user?.id}>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.display_name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Concepto
                <input
                  name="description"
                  defaultValue="Compra del hogar"
                  maxLength="255"
                  required
                />
              </label>
            </>
          )}
          <button>Revisar compra</button>
        </div>
        {(choiceError || formError) && (
          <p role="alert">{choiceError || formError}</p>
        )}
      </form>
    </article>
  );
}
