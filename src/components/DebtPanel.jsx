import { useEffect, useState } from "react";
import api, { getApiErrorMessage, unwrapCollectionResponse } from "../services/api";
import { getTodayLocalDate } from "../utils/date";
import { normalizeDecimalInput } from "../utils/amounts";
import "./debt-panel.css";

const TYPES = { loan: "Préstamo", card: "Tarjeta de crédito", revolving: "Tarjeta revolving", installments: "Compra a plazos" };
const MOVEMENTS = { payment: "Pago", draw: "Nueva compra o disposición", charge: "Cargo capitalizado", reconcile: "Conciliar saldo" };
const money = (value) => value == null ? "Sin confirmar" : new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(value);
const decimal = (value) => value === "" || value == null ? null : normalizeDecimalInput(value);
const blank = () => ({ name: "", kind: "loan", lender: "", balance: "", balance_as_of: getTodayLocalDate(), balance_estimated: false, original_principal: "", monthly_payment: "", due_day: "1", opened_on: "", maturity_on: "", tin: "", tae: "", note: "", recurring_ids: [] });

function Field({ label, form, setForm, name, type = "text", required = false, ...props }) {
  return <label className="debt-field">{label}<input type={type} required={required} value={form[name] ?? ""} onChange={(e) => setForm((f) => ({ ...f, [name]: e.target.value }))} {...props} /></label>;
}

function Projection({ result }) {
  if (!result) return null;
  if (result.status === "missing_data") return <p className="debt-muted">Faltan saldo o TIN para estimar la liquidación.</p>;
  if (result.status === "non_amortizing") return <p className="debt-warning">La cuota no cubre los intereses estimados. El capital no disminuye.</p>;
  if (result.status !== "paid") return <p className="debt-warning">La liquidación supera los 600 meses de simulación.</p>;
  return <div className="debt-projection"><strong>{result.months} meses estimados</strong><span>Intereses: {money(result.total_interest)}</span><span>Pagos futuros: {money(result.total_paid)}</span><span>Capital de la primera cuota: {money(result.first_principal)}</span></div>;
}

// Keep exactly the same request after an ambiguous response; a rejected request
// can be corrected. A successful write is never repeated just to refresh a list.
function useDebtWrite(onSaved) {
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(method, url, data) {
    if (busy) return;
    const payload = pending || { ...data, ...(method === "post" ? { idempotency_key: crypto.randomUUID() } : {}) };
    setPending(payload);
    setBusy(true);
    setError("");
    try {
      await api[method](url, payload);
      setPending(null);
      onSaved();
    } catch (err) {
      if (err?.response?.status >= 400 && err.response.status < 500) setPending(null);
      setError(getApiErrorMessage(err, "No se pudo verificar el resultado. Reintenta la misma operación."));
    } finally { setBusy(false); }
  }
  return { pending, busy, error, submit };
}

function DebtForm({ debt, recurrences, debts, onSaved, onClose }) {
  const [form, setForm] = useState(() => debt ? { ...blank(), ...debt, recurring_ids: debt.budget_links.map((r) => r.id) } : blank());
  const write = useDebtWrite(onSaved);
  const used = new Set(debts.filter((d) => d.id !== debt?.id).flatMap((d) => d.budget_links.map((r) => r.id)));
  function selectLink(row) {
    setForm((f) => ({ ...f, recurring_ids: f.recurring_ids.includes(row.id) ? f.recurring_ids.filter((id) => id !== row.id) : [...f.recurring_ids, row.id],
      ...(!debt && !f.name ? { name: row.name, monthly_payment: row.amount, due_day: String(row.due_day) } : {}) }));
  }
  function submit(e) {
    e.preventDefault();
    const payload = { name: form.name, kind: form.kind, lender: form.lender, original_principal: decimal(form.original_principal), monthly_payment: decimal(form.monthly_payment), due_day: Number(form.due_day), opened_on: form.opened_on || null, maturity_on: form.maturity_on || null, tin: decimal(form.tin), tae: decimal(form.tae), note: form.note, recurring_ids: form.recurring_ids };
    if (!debt) Object.assign(payload, { balance: decimal(form.balance), balance_as_of: decimal(form.balance) === null ? null : form.balance_as_of, balance_estimated: form.balance_estimated });
    write.submit(debt ? "patch" : "post", debt ? `/debts/${debt.id}/` : "/debts/", payload);
  }
  return <form className="debt-card debt-form" onSubmit={submit}>
    <h3>{debt ? "Editar deuda" : "Añadir deuda"}</h3>
    <p className="debt-muted">Vinculad las cuotas que ya existen en el presupuesto. No se crean gastos ni se duplican cuotas.</p>
    <fieldset disabled={write.busy || !!write.pending} className="debt-fields">
      <div className="debt-links"><strong>Cuotas del presupuesto (opcional)</strong>
        <div className="debt-checklist">{recurrences.filter((r) => !used.has(r.id) && (r.active || form.recurring_ids.includes(r.id))).map((r) => <label key={r.id}><input type="checkbox" checked={form.recurring_ids.includes(r.id)} onChange={() => selectLink(r)} /><span>{r.name} · {money(r.amount)} · día {r.due_day}{r.end_date ? ` · hasta ${r.end_date}` : ""}</span></label>)}</div>
        {!form.recurring_ids.length && <small>Sin vínculo: el saldo se registra aquí, pero las cuotas se gestionan en Gastos fijos.</small>}
      </div>
      <Field label="Nombre" form={form} setForm={setForm} name="name" required maxLength={100} />
      <label className="debt-field">Tipo<select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <Field label="Entidad (opcional)" form={form} setForm={setForm} name="lender" maxLength={100} />
      <Field label="Capital inicial (€)" form={form} setForm={setForm} name="original_principal" inputMode="decimal" />
      {!debt && <><Field label="Saldo pendiente (€)" form={form} setForm={setForm} name="balance" inputMode="decimal" placeholder="Vacío si no se conoce" /><Field label="Saldo a fecha de" form={form} setForm={setForm} name="balance_as_of" type="date" max={getTodayLocalDate()} required={form.balance !== ""} /><label className="debt-check"><input type="checkbox" checked={form.balance_estimated} onChange={(e) => setForm({ ...form, balance_estimated: e.target.checked })} />Saldo estimado, no confirmado</label></>}
      <Field label="Cuota mensual (€)" form={form} setForm={setForm} name="monthly_payment" inputMode="decimal" required />
      <Field label="Día de cobro" form={form} setForm={setForm} name="due_day" type="number" min="1" max="31" required />
      <Field label="TIN anual (%)" form={form} setForm={setForm} name="tin" inputMode="decimal" placeholder="Vacío si se desconoce" />
      <Field label="TAE (%)" form={form} setForm={setForm} name="tae" inputMode="decimal" placeholder="Vacío si se desconoce" />
      <Field label="Apertura" form={form} setForm={setForm} name="opened_on" type="date" />
      <Field label="Vencimiento contractual" form={form} setForm={setForm} name="maturity_on" type="date" />
      <label className="debt-field debt-full">Notas<textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} maxLength={1000} rows={2} placeholder="Titular, cuotas pagadas, condiciones..." /></label>
    </fieldset>
    {write.error && <p role="alert" className="debt-warning">{write.error}</p>}
    <div className="debt-actions"><button className="debt-primary" disabled={write.busy}>{write.pending ? "Reintentar" : "Guardar deuda"}</button><button type="button" disabled={write.busy || !!write.pending} onClick={onClose}>Cancelar</button></div>
  </form>;
}

function MovementForm({ debt, onSaved, onClose }) {
  const [form, setForm] = useState({ kind: debt.balance == null ? "reconcile" : "payment", date: getTodayLocalDate(), amount: "", principal: "", interest: "0", fees: "0", note: "" });
  const write = useDebtWrite(onSaved);
  const payment = form.kind === "payment";
  function submit(e) {
    e.preventDefault();
    write.submit("post", `/debts/${debt.id}/movements/`, { kind: form.kind, date: form.date, amount: decimal(form.amount), ...(payment ? { principal: decimal(form.principal), interest: decimal(form.interest), fees: decimal(form.fees) } : {}), note: form.note });
  }
  return <form onSubmit={submit} className="debt-card debt-form"><h3>Actualizar saldo · {debt.name}</h3>
    <p className="debt-warning">Solo modifica el saldo de deuda. Registrad o comprobad el gasto en el presupuesto por separado; no se crea ni se modifica ningún gasto aquí.</p>
    <fieldset disabled={write.busy || !!write.pending} className="debt-fields">
      <label className="debt-field">Movimiento<select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>{Object.entries(MOVEMENTS).filter(([k]) => debt.balance != null || k === "reconcile").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <Field label="Fecha" name="date" type="date" min={debt.balance_as_of || undefined} max={getTodayLocalDate()} form={form} setForm={setForm} required />
      <Field label={form.kind === "reconcile" ? "Saldo confirmado (€)" : "Importe total (€)"} name="amount" form={form} setForm={setForm} inputMode="decimal" required />
      {payment && <><Field label="Capital amortizado (€)" name="principal" form={form} setForm={setForm} inputMode="decimal" required /><Field label="Intereses pagados (€)" name="interest" form={form} setForm={setForm} inputMode="decimal" required /><Field label="Comisiones pagadas (€)" name="fees" form={form} setForm={setForm} inputMode="decimal" required /></>}
      <Field label="Nota (opcional)" name="note" form={form} setForm={setForm} maxLength={255} />
    </fieldset>
    {write.error && <p role="alert" className="debt-warning">{write.error}</p>}
    <div className="debt-actions"><button className="debt-primary" disabled={write.busy}>{write.pending ? "Reintentar" : "Guardar movimiento"}</button><button type="button" disabled={write.busy || !!write.pending} onClick={onClose}>Cancelar</button></div>
  </form>;
}

function DebtCard({ debt, admin, onEdit, onMove }) {
  const [history, setHistory] = useState(null);
  const [showHistory, setShowHistory] = useState(false);
  const [amount, setAmount] = useState(debt.monthly_payment);
  const [alternative, setAlternative] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function simulate(e) {
    e.preventDefault(); setBusy(true); setError(""); setAlternative(null);
    try { setAlternative(await api.get(`/debts/${debt.id}/projection/`, { params: { monthly_payment: decimal(amount) } })); }
    catch (err) { setError(getApiErrorMessage(err, "No se pudo calcular la simulación.")); }
    finally { setBusy(false); }
  }
  async function toggleHistory() {
    if (showHistory) { setShowHistory(false); return; }
    setShowHistory(true); setHistory(null);
    try { setHistory(unwrapCollectionResponse(await api.get(`/debts/${debt.id}/movements/`))); }
    catch (err) { setError(getApiErrorMessage(err, "No se pudo cargar el historial.")); setShowHistory(false); }
  }
  return <article id={`debt-${debt.id}`} className="debt-card">
    <div className="debt-card-top"><div><span className="debt-badge">{TYPES[debt.kind]}</span><h3>{debt.name}</h3><p className="debt-muted">{debt.lender || "Entidad sin indicar"}</p></div><div className="debt-balance"><small>{debt.balance_estimated ? "Saldo estimado" : debt.balance == null ? "Saldo pendiente" : "Saldo registrado"}</small><strong>{money(debt.balance)}</strong>{debt.balance_as_of && <small>{debt.balance_as_of}</small>}</div></div>
    <div className="debt-metrics"><span><small>Cuota habitual</small><strong>{money(debt.monthly_payment)}</strong></span><span><small>Cobro</small><strong>Día {debt.due_day}</strong></span><span><small>TIN / TAE</small><strong>{debt.tin == null ? "?" : `${Number(debt.tin)}%`} / {debt.tae == null ? "?" : `${Number(debt.tae)}%`}</strong></span>{debt.original_principal != null && <span><small>Capital inicial</small><strong>{money(debt.original_principal)}</strong></span>}{debt.maturity_on && <span><small>Vencimiento</small><strong>{debt.maturity_on}</strong></span>}</div>
    <div className="debt-linked"><strong>Presupuesto</strong>{debt.budget_links.length ? <ul>{debt.budget_links.map((r) => <li key={r.id}>{r.name} · {money(r.amount)}{!r.active ? " · inactiva" : ""}{r.end_date ? ` · hasta ${r.end_date}` : ""}</li>)}</ul> : <p className="debt-warning">No vinculada a cuotas de Gastos fijos.</p>}<small>La cuota real del presupuesto sigue gestionándose en Gastos fijos.</small></div>
    <Projection result={debt.projection} />
    <details><summary>Simular otra cuota mensual</summary><form onSubmit={simulate} className="debt-actions"><label className="debt-field">Cuota simulada (€)<input inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setAlternative(null); }} required /></label><button disabled={busy} className="debt-secondary">Calcular</button></form><Projection result={alternative}/><small>Estimación con TIN mensual, sin compras nuevas, comisiones ni cambios de tipo. No modifica la cuota ni el presupuesto.</small></details>
    <div className="debt-actions"><button className="debt-primary" onClick={onMove}>Actualizar saldo</button>{admin && <button className="debt-secondary" onClick={onEdit}>Editar</button>}<button onClick={toggleHistory}>{showHistory ? "Ocultar historial" : "Historial"}</button></div>
    {error && <p role="alert" className="debt-warning">{error}</p>}
    {showHistory && <ul className="debt-history">{history === null ? <li>Cargando…</li> : history.length ? history.map((row) => <li key={row.id}><strong>{MOVEMENTS[row.kind]} · {money(row.amount)}</strong><small>{row.date} · saldo {money(row.balance_after)}{row.kind === "payment" ? ` · capital ${money(row.principal)}` : ""}{row.note && ` · ${row.note}`}</small></li>) : <li>Sin movimientos todavía.</li>}</ul>}
  </article>;
}

export default function DebtPanel({ admin }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [editor, setEditor] = useState(null);
  useEffect(() => {
    let cancelled = false;
    Promise.all([api.get("/debts/"), api.get("/recurring-payments/")]).then(([d, r]) => {
      if (!cancelled) { setData({ debts: unwrapCollectionResponse(d), recurrences: unwrapCollectionResponse(r) }); setError(""); }
    }).catch((err) => { if (!cancelled) setError(getApiErrorMessage(err, "No se pudieron cargar las deudas.")); });
    return () => { cancelled = true; };
  }, [reload]);
  useEffect(() => {
    if (data && /^#debt-\d+$/.test(window.location.hash)) document.getElementById(window.location.hash.slice(1))?.scrollIntoView?.({ block: "start" });
  }, [data]);
  function saved() { setEditor(null); setData(null); setReload((n) => n + 1); }
  const debts = data?.debts || [];
  const knownCents = debts.reduce((sum, d) => sum + (d.balance == null || d.balance_estimated ? 0 : Math.round(Number(d.balance) * 100)), 0);
  const estimatedCents = debts.reduce((sum, d) => sum + (d.balance_estimated && d.balance != null ? Math.round(Number(d.balance) * 100) : 0), 0);
  const missing = debts.filter((d) => d.balance == null).length;
  return <section className="hui debt-panel" aria-label="Deudas y financiaciones">
    <header className="debt-card-top"><div><h1>Deudas</h1><p className="debt-muted">Préstamos, tarjetas y compras a plazos.</p></div>{admin && data && !editor && <button className="debt-primary" onClick={() => setEditor({ type: "create" })}>+ Añadir deuda</button>}</header>
    {error && <div role="alert" className="debt-card">{error} <button className="debt-secondary" onClick={() => setReload((n) => n + 1)}>Reintentar</button></div>}
    {!data && !error && <p role="status">Cargando deudas…</p>}
    {data && <><div className="debt-card debt-summary"><div><small>Saldo registrado total (no estimado)</small><strong>{money(knownCents / 100)}</strong></div><div><small>Saldo estimado adicional</small><strong>{money(estimatedCents / 100)}</strong></div><div><small>Deudas sin saldo registrado</small><strong>{missing}</strong></div><p className="debt-muted">No incluye compras del módulo anterior ni se suma al gasto del mes. Los saldos corresponden a sus respectivas fechas de referencia.</p></div>
      {!debts.length && !editor && <p className="debt-muted">Todavía no hay deudas registradas. Añadid una y vinculad sus cuotas existentes.</p>}
      {editor?.type === "create" && <DebtForm debts={debts} recurrences={data.recurrences} onSaved={saved} onClose={() => setEditor(null)} />}
      {debts.map((d) => editor?.id === d.id ? editor.type === "edit" ? <DebtForm key={d.id} debt={d} debts={debts} recurrences={data.recurrences} onSaved={saved} onClose={() => setEditor(null)} /> : <MovementForm key={d.id} debt={d} onSaved={saved} onClose={() => setEditor(null)} /> : <DebtCard key={d.id} debt={d} admin={admin} onEdit={() => { if (!editor) setEditor({ type: "edit", id: d.id }); }} onMove={() => { if (!editor) setEditor({ type: "move", id: d.id }); }} />)}
    </>}
  </section>;
}
