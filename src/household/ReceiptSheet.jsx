import { useEffect, useMemo, useRef, useState } from "react";
import { getCategories } from "../services/categories";
import { getApiErrorMessage } from "../services/api";
import { confirmDialog } from "../components/confirmDialog";
import HomeIcon from "./HomeIcon";
import Sheet from "./Sheet";
import {
  confirmBody,
  confirmReceipt,
  discardReceipt,
  draftLines,
  keepAsNew,
  lineCandidates,
  linkCandidate,
  money,
  pickProduct,
  unlinkCandidate,
} from "./receipts";
import "./shopping.css";

const origin = {
  chosen: null, // elegido a mano en esta revisión: no necesita etiqueta
  learned: ["ok", "Conocido"],
  guess: ["info", "Sugerido"],
  new: ["warn", "Nuevo"],
};

/** Revisión de un ticket leído: qué entra al inventario y qué gasto se guarda. */
export default function ReceiptSheet({ plan, products, members = [], user, run, onClose }) {
  const [lines, setLines] = useState(() => draftLines(plan));
  const [store, setStore] = useState(plan.store ?? "");
  const [date, setDate] = useState(plan.date);
  const [total, setTotal] = useState(plan.total);
  const [category, setCategory] = useState(plan.category ? String(plan.category) : "");
  const [payer, setPayer] = useState(user?.id ? String(user.id) : "");
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    getCategories()
      .then((rows) => active && setCategories(rows))
      .catch((err) => active && setError(getApiErrorMessage(err)));
    return () => {
      active = false;
    };
  }, []);
  const sorted = useMemo(
    () => [...products].sort((a, b) => a.name.localeCompare(b.name, "es")),
    [products],
  );
  const kept = lines.filter((row) => row.keep);
  const fresh = kept.filter((row) => row.product === "new").length;
  const change = (index, values) =>
    setLines((rows) => rows.map((row) => (row.index === index ? { ...row, ...values } : row)));
  // Cambios que dependen de la línea entera (vincular a un producto existente, deshacer…).
  // `focus` dice dónde dejar el foco después: en «Deshacer» o en el desplegable de la línea.
  const list = useRef(null);
  const pending = useRef(null);
  const reshape = (index, action, focus) => {
    if (focus) pending.current = `[data-line="${index}"] ${focus}`;
    setLines((rows) => rows.map((row) => (row.index === index ? action(row) : row)));
  };
  useEffect(() => {
    if (!pending.current) return;
    list.current?.querySelector(pending.current)?.focus();
    pending.current = null;
  }, [lines]);
  const onlyKnown = () =>
    setLines((rows) => rows.map((row) => (row.product === "new" ? { ...row, keep: false } : row)));

  async function save() {
    if (!kept.length && !category) {
      setError("Elegid una categoría para el gasto o dejad algún producto marcado.");
      return;
    }
    if (kept.some((row) => row.product === "new" && !String(row.name ?? "").trim())) {
      setError("Poned nombre a los productos nuevos o desmarcadlos.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      // El error se enseña dentro de la hoja: detrás de ella no se vería.
      const result = await confirmReceipt(
        plan.id,
        confirmBody(plan, lines, { store, date, total, category, payer }),
      );
      await run(async () => result.message);
      onClose(true);
    } catch (err) {
      setError(err?.response ? getApiErrorMessage(err) : "Sin conexión. Intentadlo de nuevo.");
    } finally {
      setSaving(false);
    }
  }
  async function discard() {
    const sure = await confirmDialog("No se guardará nada de este ticket.", {
      title: "¿Descartar el ticket?",
      danger: true,
    });
    if (sure && (await run(() => discardReceipt(plan.id), "Ticket descartado"))) onClose(true);
  }

  return (
    <Sheet title="Ticket de compra" onClose={() => onClose(false)}>
      <div className="receipt">
        <div className="receipt-status">
          <span className={"pill " + (plan.ok ? "ok" : "warn")}>
            {plan.ok ? "Las líneas cuadran con el total" : "No cuadra con el total: revísalo"}
          </span>
          <span className="pill">{plan.source === "ai" ? "Leído con IA" : "Leído sin IA"}</span>
        </div>
        {plan.duplicate && (
          <p role="alert">
            Parece el mismo ticket de una compra que ya guardaste (#{plan.duplicate}). Si lo
            guardas otra vez, se duplicarán el inventario y el gasto.
          </p>
        )}
        <div className="home-form">
          <label>
            Tienda
            <input value={store} maxLength="40" onChange={(e) => setStore(e.target.value)} />
          </label>
          <label>
            Fecha
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label>
            Total (€)
            <input inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} />
          </label>
          <label>
            Gasto en
            <select aria-label="Categoría del gasto" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">No guardar gasto</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          {category && members.length > 1 && (
            <label>
              Pagó
              <select aria-label="Quién pagó" value={payer} onChange={(e) => setPayer(e.target.value)}>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.display_name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="between receipt-head">
          <div className="list-title">
            Al inventario · {kept.length} de {lines.length}
          </div>
          {fresh > 0 && (
            <button type="button" className="link" onClick={onlyKnown}>
              Solo los que ya tengo
            </button>
          )}
        </div>
        <p className="hint">
          Lo marcado sube al inventario y sale de la lista. Lo que desmarquéis no se inventaría, y
          la app lo recordará en el próximo ticket.
        </p>
        <ul className="list receipt-lines" ref={list}>
          {lines.map((row) => {
            const [tone, label] = (row.match in origin ? origin[row.match] : origin.new) || [];
            const same = row.keep ? lineCandidates(row) : [];
            const linked = row.keep && row.linked && row.product === row.linked.id ? row.linked : null;
            // Un candidato puede no estar aún en la lista de productos cargada.
            const missing = row.product !== "new" && !products.some((p) => p.id === row.product);
            return (
              <li className={"row" + (row.keep ? "" : " off")} key={row.index} data-line={row.index}>
                <button
                  type="button"
                  className="check green"
                  aria-pressed={row.keep}
                  aria-label={(row.keep ? "No inventariar " : "Inventariar ") + row.text}
                  onClick={() => change(row.index, { keep: !row.keep })}
                >
                  <i>
                    <HomeIcon name="tick" />
                  </i>
                </button>
                <div className="text">
                  <div className="ticket-text">
                    <small>
                      {row.text} · {money.format(row.amount)}
                    </small>
                    {row.keep && label && <span className={"pill " + tone}>{label}</span>}
                  </div>
                  {row.keep && (
                    <div className="receipt-pick">
                      <select
                        aria-label={"Producto para " + row.text}
                        value={row.product}
                        onChange={(e) => {
                          const value = e.target.value;
                          const chosen = products.find((p) => String(p.id) === value);
                          reshape(row.index, (current) => pickProduct(current, value, chosen));
                        }}
                      >
                        <option value="new">Producto nuevo…</option>
                        {missing && <option value={row.product}>{row.name}</option>}
                        {sorted.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                            {p.wanted > 0 ? " · en la lista" : ""}
                          </option>
                        ))}
                      </select>
                      <input
                        className="qty"
                        type="number"
                        min="1"
                        max="999"
                        aria-label={"Unidades de " + row.text}
                        value={row.quantity}
                        onChange={(e) => change(row.index, { quantity: e.target.value })}
                      />
                    </div>
                  )}
                  {row.keep && row.product === "new" && (
                    <label className="receipt-name">
                      <span>Nombre</span>
                      <input
                        aria-label={"Nombre del producto nuevo para " + row.text}
                        value={row.name}
                        maxLength="100"
                        placeholder="Nombre del producto"
                        enterKeyHint="done"
                        onChange={(e) => change(row.index, { name: e.target.value })}
                      />
                    </label>
                  )}
                  {same.length > 0 && (
                    <div className="same-as" role="group" aria-label={"¿" + row.name + " es un producto que ya tenéis?"}>
                      <div className="same-as-head">
                        <small>¿Es el mismo que…?</small>
                        <button type="button" className="link" onClick={() => reshape(row.index, keepAsNew, "select")}>
                          No, es nuevo
                        </button>
                      </div>
                      <div className="same-as-options">
                        {same.map((candidate) => (
                          <button
                            type="button"
                            className="chip"
                            key={candidate.id}
                            onClick={() =>
                              reshape(row.index, (current) => linkCandidate(current, candidate), ".undo")
                            }
                          >
                            {candidate.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {linked && (
                    <p className="same-as done" role="status">
                      <small>Se suma a {linked.name}.</small>
                      <button
                        type="button"
                        className="link undo"
                        onClick={() => reshape(row.index, unlinkCandidate, "select")}
                      >
                        Deshacer
                      </button>
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {error && (
          <p role="alert">
            {error}
          </p>
        )}
        <div className="sheet-foot">
          <button type="button" className="btn danger" onClick={discard}>
            Descartar
          </button>
          <button type="button" className="btn" disabled={saving} onClick={save}>
            {saving ? "Guardando…" : "Guardar ticket"}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
