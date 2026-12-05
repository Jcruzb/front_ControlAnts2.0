import { useCallback, useEffect, useState } from "react";
import api, { getApiErrorMessage } from "../services/api";
import { getFamilyMembers } from "../services/familyMembers";
import { getPayerDisplayName } from "../utils/payers";

const money = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });
const field =
  "mt-2 block w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white outline-none focus:border-emerald-400/50";

// Módulo opcional de cuentas: saldos llevados a mano. Apagado no añade nada a la app.
export default function AccountsCard({ canEdit }) {
  const [state, setState] = useState(null);
  const [members, setMembers] = useState([]);
  const [draft, setDraft] = useState({ name: "", balance: "", owner: "" });
  const [checking, setChecking] = useState({}); // id -> saldo real tecleado
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api.get("/accounts/").then(setState).catch(() => setState(null)), []);
  useEffect(() => {
    load();
    getFamilyMembers().then((rows) => setMembers(Array.isArray(rows) ? rows : [])).catch(() => {});
  }, [load]);

  if (!state) return null;

  async function send(request) {
    if (busy) return;
    try {
      setBusy(true);
      setError(null);
      setState(await request());
    } catch (err) {
      setError(getApiErrorMessage(err, "No se pudo guardar"));
    } finally {
      setBusy(false);
    }
  }

  const amount = (text) => String(text).trim().replace(",", ".");

  return (
    <article className="min-w-0 rounded-3xl border border-white/8 bg-white/[0.04] p-4 shadow-[0_18px_40px_rgba(0,0,0,0.22)] sm:p-6 xl:col-span-2">
      <div className="mb-5 space-y-2">
        <h2 className="text-base font-semibold tracking-tight text-white sm:text-lg">Cuentas</h2>
        <p className="text-sm text-slate-400">
          Lleva el saldo de vuestras cuentas sin conectar el banco. Cada gasto e ingreso va solo a la
          cuenta de quien paga o cobra. Es opcional.
        </p>
      </div>

      <label className={`flex items-center gap-3 text-sm text-slate-200 ${canEdit ? "" : "opacity-70"}`}>
        <input
          type="checkbox"
          checked={state.enabled}
          disabled={!canEdit || busy}
          onChange={(event) => send(() => api.patch("/accounts/", { enabled: event.target.checked }))}
        />
        Llevar el saldo de las cuentas
      </label>

      {state.enabled ? (
        <div className="mt-5 space-y-4">
          {state.accounts.length === 0 ? (
            <p className="text-sm text-slate-400">Aún no hay cuentas. Añade la primera con su saldo de hoy.</p>
          ) : null}
          {state.accounts.map((account) => (
            <div key={account.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="min-w-0 text-sm font-medium text-white">
                  {account.name}{" "}
                  <span className="text-xs font-normal text-slate-400">· {account.owner_name || "Común"}</span>
                </p>
                <p className="text-lg font-semibold text-white">{money.format(account.balance)}</p>
              </div>
              {canEdit ? (
                <form
                  className="mt-3 flex flex-wrap items-end gap-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const value = amount(checking[account.id] ?? "");
                    if (value === "" || Number.isNaN(Number(value))) return;
                    send(() => api.patch(`/accounts/${account.id}/`, { balance: value })).then(() =>
                      setChecking((current) => ({ ...current, [account.id]: "" }))
                    );
                  }}
                >
                  <label className="min-w-0 flex-1 text-xs text-slate-400">
                    Saldo real que ves en el banco
                    <input
                      inputMode="decimal"
                      value={checking[account.id] ?? ""}
                      onChange={(event) => setChecking((current) => ({ ...current, [account.id]: event.target.value }))}
                      placeholder="0,00"
                      className={field}
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex h-11 items-center rounded-2xl border border-white/10 bg-white/[0.06] px-4 text-sm font-medium text-white disabled:opacity-40"
                  >
                    Cuadrar
                  </button>
                </form>
              ) : null}
            </div>
          ))}

          {canEdit ? (
            <form
              className="grid gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:grid-cols-[1.4fr_1fr_1fr_auto] sm:items-end"
              onSubmit={(event) => {
                event.preventDefault();
                if (!draft.name.trim()) return;
                send(() =>
                  api.post("/accounts/", {
                    name: draft.name,
                    balance: amount(draft.balance) || "0",
                    owner: draft.owner ? Number(draft.owner) : null,
                  })
                ).then(() => setDraft({ name: "", balance: "", owner: "" }));
              }}
            >
              <label className="text-xs text-slate-400">
                Nueva cuenta
                <input
                  value={draft.name}
                  maxLength={60}
                  onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
                  placeholder="Cuenta común"
                  className={field}
                />
              </label>
              <label className="text-xs text-slate-400">
                Saldo de hoy
                <input
                  inputMode="decimal"
                  value={draft.balance}
                  onChange={(event) => setDraft((current) => ({ ...current, balance: event.target.value }))}
                  placeholder="0,00"
                  className={field}
                />
              </label>
              <label className="text-xs text-slate-400">
                De quién es
                <select
                  value={draft.owner}
                  onChange={(event) => setDraft((current) => ({ ...current, owner: event.target.value }))}
                  className={field}
                >
                  <option value="">Común</option>
                  {members.map((member) => (
                    <option key={member.id} value={member.id}>
                      {getPayerDisplayName(member)}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-11 items-center justify-center rounded-2xl bg-emerald-500 px-5 text-sm font-semibold text-slate-950 disabled:opacity-40"
              >
                Añadir
              </button>
            </form>
          ) : null}
        </div>
      ) : null}

      {error ? <p className="mt-4 text-sm text-rose-300">{error}</p> : null}
    </article>
  );
}
