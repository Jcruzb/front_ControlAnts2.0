import { useMemo, useState } from "react";
import QuickAddExpense from "./QuickAddExpense";
import { getPayerDisplayName } from "../utils/payers";
import { formatDifference, formatMoney } from "../utils/budgetList";
import {
  getPaidAmount,
  getPaymentStatus,
  getPendingAmount,
  isMonthCompleted,
  PAYMENT_STATUS_LABELS,
} from "../utils/recurringMonthStatus";

function getBudgetCardTitle(item, type) {
  if (!item) return "";

  if (typeof item?.name === "string" && item.name.trim()) {
    return item.name.trim();
  }

  if (typeof item?.category_detail?.name === "string" && item.category_detail.name.trim()) {
    return item.category_detail.name.trim();
  }

  if (typeof item?.category_name === "string" && item.category_name.trim()) {
    return item.category_name.trim();
  }

  if (typeof item?.category === "string" && item.category.trim()) {
    return item.category.trim();
  }

  if (type === "planned" && item?.category != null) {
    return String(item.category);
  }

  return "Sin categoría";
}

export default function BudgetItem({
  type = "planned",
  item,
  icon = "💸",
  isExpanded = false,
  onToggle,
  onQuickAddSubmit,
  onQuickPayTotal,
  onQuickRevertTotal,
  quickActionLoading = null,
  canQuickRevert = false,
  budgetYear,
  budgetMonth,
  onOpenDetails,
  payers = [],
  payersError = null,
}) {
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);

  const title = useMemo(() => {
    return getBudgetCardTitle(item, type);
  }, [item, type]);

  const statusStyles = useMemo(() => {
    switch (item?.status) {
      case "over":
        return {
          bar: "bg-red-400",
          hint: "text-red-300",
          hintText: "Os habéis pasado",
        };
      case "warning":
        return {
          bar: "bg-amber-400",
          hint: "text-amber-300",
          hintText: "Ojo, os queda poco margen",
        };
      default:
        return {
          bar: "bg-emerald-400",
          hint: "text-emerald-300",
          hintText: "Vais bien",
        };
      }
  }, [item?.status]);

  const progress = useMemo(() => {
    const raw = Number(item?.percentage_used ?? 0);
    return Math.max(0, Math.min(100, raw));
  }, [item?.percentage_used]);
  const payerName = item?.payer_detail ? getPayerDisplayName(item.payer_detail) : null;
  const isRecurring = type === "recurring";
  const completed = isMonthCompleted(item);
  const paymentStatus = getPaymentStatus(item);
  const paidAmount = getPaidAmount(item);
  const pendingAmount = getPendingAmount(item);
  const paymentStatusStyles = useMemo(() => {
    switch (paymentStatus) {
      case "covered":
      case "completed":
        return "border-emerald-400/30 bg-emerald-500/15 text-emerald-100";
      case "exceeded":
        return "border-red-400/30 bg-red-500/15 text-red-100";
      case "partially_paid":
        return "border-amber-400/30 bg-amber-500/15 text-amber-100";
      default:
        return "border-white/15 bg-white/[0.07] text-slate-200";
    }
  }, [paymentStatus]);

  const handleQuickAddSubmit = async (payload) => {
    if (typeof onQuickAddSubmit === "function") {
      await onQuickAddSubmit(payload);
    }
    setIsQuickAddOpen(false);
  };

  if (!item) return null;

  const quickActionLabel =
    canQuickRevert === true ? "Revertir pago" : "Pagar total";
  const quickActionAriaLabel =
    canQuickRevert === true
      ? `Revertir pago de ${title}`
      : `Pagar total de ${title}`;
  const quickActionHandler =
    canQuickRevert === true ? onQuickRevertTotal : onQuickPayTotal;
  const quickActionPendingLabel =
    canQuickRevert === true ? "Revirtiendo..." : "Pagando...";
  const badgeLabel =
    PAYMENT_STATUS_LABELS[paymentStatus] || (isRecurring ? "Pago fijo" : "Planificado");
  const detailsId = `budget-item-detail-${type}-${item.id}`;
  const toggleLabel = isExpanded
    ? `Ocultar detalle de ${title}`
    : `Ver detalle de ${title}`;

  return (
    <>
      <div
        className={`group w-full min-w-0 max-w-full overflow-hidden rounded-[30px] border bg-white/[0.04] p-4 shadow-[0_18px_40px_rgba(0,0,0,0.22)] backdrop-blur-sm transition hover:bg-white/[0.055] sm:p-5 ${
          isExpanded ? "border-blue-300/25" : "border-white/8 hover:border-white/12"
        }`}
      >
        <button
          type="button"
          onClick={() => onToggle?.(item, type)}
          aria-expanded={isExpanded}
          aria-controls={detailsId}
          aria-label={toggleLabel}
          className="w-full text-left"
        >
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.05] text-lg shadow-inner">
              {icon}
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-base font-semibold tracking-tight text-white">
                    {title}
                  </h3>
                  <p className="mt-1 break-words text-xs text-slate-400">
                    {formatMoney(paidAmount)} pagados de {formatMoney(item.planned_amount)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${paymentStatusStyles}`}
                  >
                    {badgeLabel}
                  </span>
                  <span
                    className={`text-sm text-slate-400 transition ${
                      isExpanded ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  >
                    ⌄
                  </span>
                </div>
              </div>
            </div>
          </div>
        </button>

        <div id={detailsId} hidden={!isExpanded}>
          {isExpanded ? (
            <div className="mt-4 space-y-4 border-t border-white/8 pt-4">
              {payerName ? (
                <p className="text-xs text-slate-500">Paga: {payerName}</p>
              ) : null}

              {isRecurring ? (
                <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="rounded-2xl border border-white/8 bg-black/20 p-3"><p className="text-[11px] text-slate-500">Planificado</p><p className="mt-1 font-semibold text-white">{formatMoney(item.planned_amount)}</p></div>
                  <div className="rounded-2xl border border-white/8 bg-black/20 p-3"><p className="text-[11px] text-slate-500">Pagado</p><p className="mt-1 font-semibold text-white">{formatMoney(paidAmount)}</p></div>
                  <div className="rounded-2xl border border-white/8 bg-black/20 p-3"><p className="text-[11px] text-slate-500">Por pagar</p><p className="mt-1 font-semibold text-white">{formatMoney(pendingAmount)}</p></div>
                  <div className="rounded-2xl border border-white/8 bg-black/20 p-3"><p className="text-[11px] text-slate-500">Diferencia</p><p className="mt-1 break-words text-sm font-semibold text-white">{formatDifference(item.difference_amount)}</p></div>
                </div>
              ) : null}

              {completed ? (
                <p className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-3 text-sm text-emerald-100">
                  Este pago está completado para este mes. Reabridlo para modificar sus movimientos.
                </p>
              ) : null}

              <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:flex-row sm:justify-end">
                {typeof quickActionHandler === "function" && !completed && (
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      quickActionHandler(item, type);
                    }}
                    disabled={quickActionLoading !== null}
                    className={`w-full rounded-2xl px-4 py-2.5 text-sm font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto ${
                      canQuickRevert
                        ? "border border-white/10 bg-white/[0.05] text-slate-100 hover:border-white/20 hover:bg-white/[0.09]"
                        : "border border-emerald-400/20 bg-emerald-500/10 text-emerald-100 hover:bg-emerald-500/20"
                    }`}
                    aria-label={quickActionAriaLabel}
                  >
                    {quickActionLoading !== null
                      ? quickActionPendingLabel
                      : quickActionLabel}
                  </button>
                )}

                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setIsQuickAddOpen(true);
                  }}
                  disabled={completed}
                  className="w-full shrink-0 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:border-white/20 hover:bg-white/[0.1] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                  aria-label={`Añadir gasto a ${title}`}
                >
                  + gasto
                </button>

                {typeof onOpenDetails === "function" ? (
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onOpenDetails(item, type);
                    }}
                    className="w-full shrink-0 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:border-white/20 hover:bg-white/[0.1] active:scale-[0.98] sm:w-auto"
                    aria-label={`Ver historial de ${title}`}
                  >
                    Ver detalle
                  </button>
                ) : null}
              </div>

              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <div className="min-w-0">
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className={`h-full rounded-full ${statusStyles.bar}`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500">
                      {progress.toFixed(2)}% consumido
                    </span>
                    <span className={`break-words text-right ${statusStyles.hint}`}>
                    {getPendingAmount(item) >= 0
                        ? `${formatMoney(getPendingAmount(item))} ${isRecurring ? "por pagar" : "disponibles"}`
                        : statusStyles.hintText}
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3 text-right">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-slate-500">
                    Restante
                  </p>
                  <p className="mt-1 text-lg font-semibold text-white">
                    {formatMoney(getPendingAmount(item))}
                  </p>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <QuickAddExpense
        isOpen={isQuickAddOpen && !completed}
        onClose={() => setIsQuickAddOpen(false)}
        budgetYear={budgetYear}
        budgetMonth={budgetMonth}
        context={{
          name: title,
          type,
          categoryIcon: icon,
          categoryId: item.category,
          plannedExpenseId: type === "planned" ? item.id : null,
          recurringPaymentId: type === "recurring" ? item.id : null,
          payer: item.payer,
        }}
        payers={payers}
        payersError={payersError}
        onSubmit={handleQuickAddSubmit}
      />
    </>
  );
}
