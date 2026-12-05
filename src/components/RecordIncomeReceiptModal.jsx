import { useMemo, useState } from "react";
import { getTodayLocalDate } from "../utils/date";
import { parseAmount } from "../utils/amounts";
import { dateBounds, defaultDateIn } from "../utils/period";
import { usePeriodWindow } from "../hooks/usePeriodWindow";

export default function RecordIncomeReceiptModal({
  isOpen,
  onClose,
  onSubmit,
  item,
  budgetYear,
  budgetMonth,
  loading = false,
  error = null,
}) {
  const periodWindow = usePeriodWindow(budgetYear, budgetMonth);
  // Una nómina puede llegar antes del inicio previsto: es la que abre el periodo.
  const { min: minDate, max: maxDate } = useMemo(
    () => dateBounds(periodWindow, { payroll: Boolean(item?.opens_period) }),
    [periodWindow, item?.opens_period]
  );

  const resolvedIncome = item?.resolved_income || null;
  const plannedAmount = item?.planned_amount ?? "";

  const [form, setForm] = useState(() => ({
    amount: resolvedIncome?.amount ?? plannedAmount ?? "",
    date: resolvedIncome?.date ?? defaultDateIn(periodWindow, getTodayLocalDate()),
    description: resolvedIncome?.description ?? item?.description ?? "",
  }));
  const [amountError, setAmountError] = useState(null);

  if (!isOpen || !item) return null;

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;
    const amount = parseAmount(form.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setAmountError("Introduce un importe válido mayor que 0");
      return;
    }

    if (!form.date || form.date < minDate || form.date > maxDate) {
      setAmountError("La fecha debe pertenecer al mes seleccionado");
      return;
    }
    setAmountError(null);
    await onSubmit({
      amount: amount.toFixed(2),
      date: form.date,
      description: form.description || "",
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/70 p-3 backdrop-blur-sm sm:items-center sm:justify-center">
      <div role="dialog" aria-modal="true" aria-labelledby="income-receipt-title" className="w-full max-h-[90dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-white/10 bg-[#0d1117] p-5 shadow-[0_30px_80px_rgba(0,0,0,0.55)] sm:max-w-md">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-slate-400">Registrar cobro</p>
            <h3 id="income-receipt-title" className="text-lg font-semibold tracking-tight text-white">
              {item.name || "Ingreso planificado"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-2xl border border-white/8 bg-white/[0.04] px-3 py-1.5 text-sm text-slate-300 transition hover:bg-white/[0.08]"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-sm text-slate-300">Este cobro se registra solo en el mes seleccionado. El importe previsto de los próximos meses no cambia.</p>
          <div>
            <label className="block text-sm font-medium text-slate-200">
              Importe cobrado
            </label>
            <input
              aria-label="Importe cobrado"
              type="text"
              inputMode="decimal"
              min="0"
              value={form.amount}
              onChange={(event) => {
                setAmountError(null);
                setForm((current) => ({ ...current, amount: event.target.value }));
              }}
              required
              className="mt-2 w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-blue-400/50"
            />
            {amountError ? (
              <p className="mt-2 text-sm text-red-200">{amountError}</p>
            ) : null}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-200">
              Fecha
            </label>
            <input
              aria-label="Fecha de cobro"
              type="date"
              value={form.date}
              min={minDate}
              max={maxDate}
              onChange={(event) =>
                setForm((current) => ({ ...current, date: event.target.value }))
              }
              required
              className="mt-2 w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white outline-none transition focus:border-blue-400/50"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-200">
              Descripción
            </label>
            <input
              type="text"
              value={form.description}
              onChange={(event) =>
                setForm((current) => ({ ...current, description: event.target.value }))
              }
              placeholder="Ej: Ajuste por bonus, variable, atraso..."
              className="mt-2 w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-blue-400/50"
            />
          </div>

          {error && (
            <div className="rounded-2xl border border-red-400/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {error}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-2xl bg-emerald-400 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:opacity-50"
            >
              {loading ? "Guardando..." : "Registrar cobro"}
            </button>
            <button
              type="button"
              onClick={onClose}
            disabled={loading}
              className="flex-1 rounded-2xl border border-white/10 bg-white/[0.04] py-3 text-sm font-medium text-slate-200 transition hover:bg-white/[0.08]"
            >
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
