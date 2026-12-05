import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getApiErrorMessage } from "../services/api";
import { add, edit } from "./service";
import ReceiptSheet from "./ReceiptSheet";
import { estimatedCost, money, openReceipt, pendingReceipts, priceChange, priceText, scanReceipt } from "./receipts";
import Checkout from "./Checkout";
import HomeIcon from "./HomeIcon";
import ProductSheet from "./ProductSheet";
import QuickAdd from "./QuickAdd";
import { locations, rhythmText, suggestions } from "./products";

function useCart(scope) {
  const key = "controlants.hogar.carro." + scope;
  const [cart, setCart] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) || {};
    } catch {
      return {};
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(cart));
    } catch {
      /* El carro sigue en memoria. */
    }
  }, [key, cart]);
  return [cart, setCart];
}

/** Lista de la compra: añadir de un tirón, tachar en el súper y cerrar la compra. */
export default function ShoppingList({ products, members, user, run, scope }) {
  // El carro (lo ya cogido) vive en este dispositivo, así funciona sin cobertura.
  const [cart, setCart] = useCart(scope);
  const [editing, setEditing] = useState(null);
  const [paying, setPaying] = useState(false);
  // Ticket: se lee al elegir la foto o el PDF y se revisa antes de guardar nada.
  const picker = useRef(null);
  const [ticket, setTicket] = useState({ plan: null, reading: false, error: "", pending: [] });
  const loadPending = useCallback(
    () =>
      pendingReceipts()
        .then((pending) => setTicket((t) => ({ ...t, pending: Array.isArray(pending) ? pending : [] })))
        .catch(() => {}),
    [],
  );
  useEffect(() => {
    loadPending();
  }, [loadPending]);
  async function readTicket(action) {
    setTicket((t) => ({ ...t, reading: true, error: "" }));
    try {
      const plan = await action();
      setTicket((t) => ({ ...t, reading: false, plan }));
    } catch (err) {
      const message =
        err?.response?.status === 413
          ? "El archivo pesa demasiado. Prueba con una foto más pequeña o con el PDF."
          : err?.response
            ? getApiErrorMessage(err)
            : "Sin conexión. Inténtalo de nuevo cuando vuelva la red.";
      setTicket((t) => ({ ...t, reading: false, error: message }));
    }
  }
  const cost = useMemo(() => estimatedCost(products), [products]);
  const wanted = useMemo(() => products.filter((p) => p.wanted > 0), [products]);
  const picked = wanted.filter((p) => Number(cart[p.id]) > 0);
  const groups = useMemo(() => {
    const map = new Map();
    [...wanted]
      .sort((a, b) => (a.aisle || "￿").localeCompare(b.aisle || "￿") || a.name.localeCompare(b.name))
      .forEach((p) => {
        const name = p.aisle || "";
        map.set(name, [...(map.get(name) || []), p]);
      });
    return [...map];
  }, [wanted]);
  const aisles = [...new Set(products.map((p) => p.aisle).filter(Boolean))];
  const quantities = Object.fromEntries(picked.map((p) => [p.id, cart[p.id]]));

  const toggle = (p) =>
    setCart((current) => {
      const next = { ...current };
      if (Number(next[p.id]) > 0) delete next[p.id];
      else next[p.id] = p.wanted;
      return next;
    });
  // Sugerencias por tendencia de compra: siempre con un toque, nunca solas.
  const suggested = useMemo(() => suggestions(products), [products]);
  const today = () => new Date().toLocaleDateString("sv-SE");
  const addSuggested = (p) =>
    run(() => edit("products", p.id, { wanted: 1, version: p.version }), "Añadido a la lista");
  const stillHave = (p) => run(() => edit("products", p.id, { checked_on: today(), version: p.version }));
  const ranOut = (p) =>
    run(() => edit("products", p.id, { stock: 0, wanted: 1, version: p.version }), "Añadido a la lista");
  const change = (p, delta) =>
    run(() =>
      edit("products", p.id, {
        wanted: Math.max(0, p.wanted + delta),
        version: p.version,
      }),
      p.wanted + delta <= 0 ? "Quitado de la lista" : "",
    );

  return (
    <>
      <QuickAdd
        label="Añadir a la lista"
        placeholder="Leche, 2 pan y huevos"
        onSubmit={(text) =>
          run(async () => (await add("command", { message: "Apunta " + text })).reply)
        }
      />
      <p className="hint">
        Escribe o dicta varios productos a la vez. La cantidad es opcional.
      </p>
      <div className="ticket-bar">
        <input
          ref={picker}
          type="file"
          accept="image/*,application/pdf"
          hidden
          aria-label="Foto o PDF del ticket"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) readTicket(() => scanReceipt(file));
          }}
        />
        <button
          type="button"
          className="btn ghost"
          disabled={ticket.reading}
          onClick={() => picker.current?.click()}
        >
          <HomeIcon name="ticket" />
          {ticket.reading ? "Leyendo el ticket…" : "Escanear ticket"}
        </button>
        <small>
          Foto o PDF: pasa la compra al inventario, la quita de la lista y guarda el gasto.
        </small>
      </div>
      {ticket.error && <p role="alert">{ticket.error}</p>}
      {ticket.pending.map((row) => (
        <button
          type="button"
          className="row tap ticket-pending"
          key={row.id}
          disabled={ticket.reading}
          onClick={() => readTicket(() => openReceipt(row.id))}
        >
          <span className="text">
            <strong>Ticket sin guardar · {row.store}</strong>
            <small>
              {[row.total != null && money.format(row.total), row.lines + " líneas"].filter(Boolean).join(" · ")}
            </small>
          </span>
          <span className="pill info">Revisar</span>
        </button>
      ))}
      {suggested.length > 0 && (
        <details className="suggested">
          <summary>
            Sugeridos por vuestras compras <span className="pill info">{suggested.length}</span>
          </summary>
          {suggested.map(({ product: p, ask }) => (
            <div className="row" key={p.id}>
              <div className="row-main">
                <strong>{ask ? `¿Queda ${p.name.toLowerCase()}?` : p.name}</strong>
                <small>{rhythmText(p.rhythm)}</small>
              </div>
              {ask ? (
                <span className="suggested-actions">
                  <button type="button" className="chip" onClick={() => stillHave(p)}>
                    Queda
                  </button>
                  <button type="button" className="chip" onClick={() => ranOut(p)}>
                    Se acabó
                  </button>
                </span>
              ) : (
                <button type="button" className="chip" onClick={() => addSuggested(p)}>
                  Añadir
                </button>
              )}
            </div>
          ))}
        </details>
      )}
      {cost && (
        <p className="hint">
          Coste aproximado de la lista: {money.format(cost.total)}
          {cost.missing > 0 ? ` (faltan precios de ${cost.missing})` : ""}, según tus últimos tickets.
        </p>
      )}

      {!wanted.length && (
        <div className="list">
          <p className="empty">La lista está vacía. Añade lo que haga falta arriba.</p>
        </div>
      )}
      {groups.map(([aisle, rows]) => (
        <section key={aisle || "sin-pasillo"}>
          {(aisle || groups.length > 1) && (
            <div className="list-title">{aisle || "Otros"}</div>
          )}
          <ul className="list">
            {rows.map((p) => {
              const inCart = Number(cart[p.id]) > 0;
              return (
                <li className={"row" + (inCart ? " done" : "")} key={p.id}>
                  <button
                    type="button"
                    className="check green"
                    aria-pressed={inCart}
                    aria-label={(inCart ? "Sacar del carro " : "Ya lo tengo: ") + p.name}
                    onClick={() => toggle(p)}
                  >
                    <i>
                      <HomeIcon name="tick" />
                    </i>
                  </button>
                  <button type="button" className="row-main" onClick={() => setEditing(p)}>
                    <strong>{p.name}</strong>
                    <small>
                      {[
                        locations[p.location],
                        p.unit !== "unidades" && p.unit,
                        p.stock > 0 && p.stock + " en casa",
                        priceText(p),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      {priceChange(p) ? (
                        <span className={"pill " + (p.prices.change > 0 ? "warn" : "ok")} style={{ marginLeft: 6 }}>
                          {priceChange(p)}
                        </span>
                      ) : null}
                    </small>
                  </button>
                  <span className="stepper">
                    <button type="button" aria-label={"Una menos de " + p.name} onClick={() => change(p, -1)}>
                      −
                    </button>
                    <output aria-label={"Cantidad de " + p.name}>{p.wanted}</output>
                    <button type="button" aria-label={"Una más de " + p.name} onClick={() => change(p, 1)}>
                      +
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {picked.length > 0 && !paying && (
        <div className="cartbar">
          <span>
            {picked.length} de {wanted.length} en el carro
          </span>
          <button type="button" className="btn" onClick={() => setPaying(true)}>
            Terminar compra
          </button>
        </div>
      )}
      {(paying || !picked.length) && (
        <Checkout
          products={products}
          members={members}
          user={user}
          run={run}
          scope={scope}
          embedded
          quantities={paying ? quantities : undefined}
          onDone={() => {
            setCart({});
            setPaying(false);
          }}
          onCancel={paying ? () => setPaying(false) : undefined}
        />
      )}
      {ticket.plan && (
        <ReceiptSheet
          key={ticket.plan.id}
          plan={ticket.plan}
          products={products}
          members={members}
          user={user}
          run={run}
          onClose={(changed) => {
            setTicket((t) => ({ ...t, plan: null }));
            if (changed) loadPending();
          }}
        />
      )}
      {editing && (
        <ProductSheet
          product={products.find((p) => p.id === editing.id) || editing}
          shopping
          aisles={aisles}
          run={run}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
