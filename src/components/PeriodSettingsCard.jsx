import { useEffect, useState } from "react";
import api, { getApiErrorMessage } from "../services/api";
import { useBudgetMonth } from "../hooks/useBudgetMonth";

const MODES = [
  ["calendar", "El día 1", "El mes natural, del 1 al último día."],
  ["payday", "Con la primera nómina", "El mes empieza el día en que cobra el primero de la casa."],
];

// Cómo empieza el mes de la familia. Solo lo cambia un administrador.
export default function PeriodSettingsCard({ canEdit }) {
  const { periodSettings, refreshPeriod } = useBudgetMonth();
  const [mode, setMode] = useState("calendar");
  const [hint, setHint] = useState(25);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  // Al entrar, pedir el estado actual: las nóminas se marcan en otra pantalla.
  useEffect(() => {
    refreshPeriod();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!periodSettings) return;
    setMode(periodSettings.mode);
    setHint(periodSettings.payday_hint);
  }, [periodSettings]);

  if (!periodSettings) return null;

  const dirty = mode !== periodSettings.mode || Number(hint) !== periodSettings.payday_hint;

  async function save(event) {
    event.preventDefault();
    if (saving) return;
    try {
      setSaving(true);
      setError(null);
      setMessage(null);
      await api.patch("/period/", { mode, payday_hint: Number(hint) || 25 });
      await refreshPeriod();
      setMessage("Guardado.");
    } catch (err) {
      setError(getApiErrorMessage(err, "No se pudo guardar"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="min-w-0 rounded-3xl border border-white/8 bg-white/[0.04] p-4 shadow-[0_18px_40px_rgba(0,0,0,0.22)] sm:p-6 xl:col-span-2">
      <div className="mb-5 space-y-2">
        <h2 className="text-base font-semibold tracking-tight text-white sm:text-lg">
          Inicio del mes
        </h2>
        <p className="text-sm text-slate-400">
          Decide cuándo empieza cada mes del presupuesto. Los meses anteriores al cambio no se tocan.
        </p>
      </div>

      <form className="space-y-4" onSubmit={save}>
        <div className="grid gap-3 sm:grid-cols-2">
          {MODES.map(([value, title, detail]) => (
            <label
              key={value}
              className={`flex min-w-0 cursor-pointer gap-3 rounded-2xl border p-4 transition ${
                mode === value
                  ? "border-emerald-400/50 bg-emerald-400/[0.06]"
                  : "border-white/10 bg-white/[0.03]"
              } ${canEdit ? "" : "cursor-default opacity-70"}`}
            >
              <input
                type="radio"
                name="period-mode"
                className="mt-1"
                value={value}
                checked={mode === value}
                disabled={!canEdit}
                onChange={() => setMode(value)}
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-white">{title}</span>
                <span className="mt-1 block text-xs text-slate-400">{detail}</span>
              </span>
            </label>
          ))}
        </div>

        {mode === "payday" ? (
          <div className="space-y-3">
            <label className="block text-sm font-medium text-slate-200">
              Día habitual de cobro
              <input
                type="number"
                min="1"
                max="31"
                value={hint}
                disabled={!canEdit}
                onChange={(event) => setHint(event.target.value)}
                className="mt-2 block w-28 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white outline-none focus:border-emerald-400/50"
              />
            </label>
            <p className="text-xs text-slate-400">
              Sirve para prever el inicio mientras no ha entrado la nómina. El inicio real lo fija el
              primer cobro de un ingreso marcado como nómina.
            </p>
            {periodSettings.mode === "payday" && periodSettings.payroll_plans === 0 ? (
              <p className="rounded-2xl border border-amber-400/30 bg-amber-400/[0.06] px-4 py-3 text-xs text-amber-200">
                Ningún ingreso previsto está marcado como nómina. Márcalo al editarlo en Ingresos
                para que su cobro abra el mes.
              </p>
            ) : null}
          </div>
        ) : null}

        {error ? <p className="text-sm text-rose-300">{error}</p> : null}
        {message && !dirty ? <p className="text-sm text-emerald-300">{message}</p> : null}

        {canEdit ? (
          <button
            type="submit"
            disabled={!dirty || saving}
            className="inline-flex h-11 items-center justify-center rounded-2xl bg-emerald-500 px-5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving ? "Guardando…" : "Guardar"}
          </button>
        ) : (
          <p className="text-xs text-slate-500">Solo un administrador puede cambiarlo.</p>
        )}
      </form>
    </article>
  );
}
