import { useState } from "react";
import { formatEuros, groupSummary, pendingCaption } from "../../utils/budgetList";

// Lo que va dentro de <details> no hereda `box-sizing` (index.css lo pone en
// `inherit` y el hueco interno del navegador lo corta): sin esto las tarjetas
// con `w-full` y relleno se salen del ancho en móvil.
const BORDER_BOX = { boxSizing: "border-box" };

const NOTE_CLASS =
  "rounded-[28px] border border-dashed border-[color:var(--line)] p-5 text-sm text-[color:var(--muted)]";
const SEPARATOR_CLASS =
  "px-1 pt-2 text-[11px] uppercase tracking-[0.2em] text-[color:var(--muted)]";

// Pagos del mes en dos grupos: «Pendientes» a la vista y «Pagados» plegado,
// con los filtros entre ambos. Solo ordena y presenta: cada fila la pinta
// `renderRow` con sus acciones de siempre. Colores con los tokens de la app.
export default function PaymentGroups({
  groups,
  filters = null,
  noPayments = false, // el mes no tiene ningún pago
  noMatches = false, // hay pagos, pero los filtros no dejan ver ninguno
  allPaidLabel = null, // «Todo pagado este mes», si procede decirlo
  showNoPendingNote = false,
  filtersActive = false,
  paidFilterChosen = false, // se ha filtrado por un estado ya pagado
  renderRow,
}) {
  const { pending, paid } = groups;
  const firstVariableIndex = paid.rows.findIndex((row) => row.type === "variable");
  // Lo que decide la persona manda; mientras no toque, se abre solo al filtrar.
  const [paidChoice, setPaidChoice] = useState(null);
  // Pedir expresamente los pagados gana a haber cerrado el grupo antes.
  const [lastPaidFilter, setLastPaidFilter] = useState(paidFilterChosen);
  if (paidFilterChosen !== lastPaidFilter) {
    setLastPaidFilter(paidFilterChosen);
    if (paidFilterChosen) setPaidChoice(null);
  }
  const paidOpen = paidChoice ?? filtersActive;

  if (noPayments) {
    return <p className={NOTE_CLASS}>Este mes aún no tiene pagos previstos.</p>;
  }

  let top = null;
  if (noMatches) {
    top = <p className={NOTE_CLASS}>No hay pagos del mes con estos filtros.</p>;
  } else if (pending.count > 0) {
    top = (
      <section className="min-w-0 space-y-3" aria-labelledby="budget-pending-title">
        <div className="min-w-0 px-1">
          <h2
            id="budget-pending-title"
            tabIndex={-1}
            className="scroll-mt-24 break-words text-xl font-semibold tracking-tight text-[color:var(--ink)] outline-none sm:text-2xl"
          >
            {groupSummary(pending.count, pending.totalCents, "pendiente", "pendientes")}
          </h2>
          {pending.overdueCount > 0 ? (
            <p className="mt-1 text-sm text-[color:var(--orange)]">
              {pending.overdueCount === 1 ? "1 vencido" : `${pending.overdueCount} vencidos`}
            </p>
          ) : null}
        </div>

        <ul className="m-0 min-w-0 list-none space-y-3 p-0">
          {pending.rows.map((row, index) => {
            const caption = pendingCaption(row);

            return (
              <li key={row.key} className="min-w-0">
                {index === pending.firstUndatedIndex ? (
                  <p className={`mb-3 ${SEPARATOR_CLASS}`}>Sin fecha</p>
                ) : null}
                {caption || row.overdue ? (
                  <p className="mb-1.5 flex min-w-0 flex-wrap items-center gap-2 px-2 text-xs text-[color:var(--muted)]">
                    {row.overdue ? (
                      <span className="rounded-full border border-[color:var(--orange)] bg-[var(--surface)] px-2 py-0.5 text-[11px] font-semibold text-[color:var(--orange)]">
                        Vencido
                      </span>
                    ) : null}
                    <span className="min-w-0 break-words">{caption}</span>
                  </p>
                ) : null}
                {renderRow(row)}
              </li>
            );
          })}
        </ul>
      </section>
    );
  } else if (allPaidLabel) {
    top = (
      <p
        id="budget-pending-title"
        tabIndex={-1}
        role="status"
        className="flex min-w-0 scroll-mt-24 items-center gap-3 rounded-[28px] border border-[color:var(--line)] bg-[var(--green-soft)] px-4 py-3.5 text-base font-semibold text-[color:var(--ink)] outline-none"
      >
        <span
          aria-hidden="true"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--green)] text-sm text-[color:var(--surface)]"
        >
          ✓
        </span>
        <span className="min-w-0 break-words">{allPaidLabel}</span>
      </p>
    );
  } else if (showNoPendingNote) {
    top = <p className={NOTE_CLASS}>Ningún pago pendiente con estos filtros.</p>;
  }

  return (
    <div id="budget-payments" className="min-w-0 max-w-full scroll-mt-24 space-y-4">
      {top}
      {filters}
      {!noMatches && paid.count > 0 ? (
        <details
          className="group/paid min-w-0"
          open={paidOpen}
          onToggle={(event) => {
            // Abierto por el navegador (p. ej. al buscar en la página).
            if (event.currentTarget.open !== paidOpen) setPaidChoice(event.currentTarget.open);
          }}
        >
          <summary
            style={BORDER_BOX}
            onClick={(event) => {
              event.preventDefault();
              setPaidChoice(!paidOpen);
            }}
            className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl border border-[color:var(--line)] bg-[var(--surface)] px-4 py-3.5 text-sm font-semibold text-[color:var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[color:var(--accent)] [&::-webkit-details-marker]:hidden"
          >
            <span className="min-w-0 break-words">
              {groupSummary(paid.count, paid.totalCents, "pagado", "pagados")}
            </span>
            <span
              aria-hidden="true"
              className="shrink-0 text-[color:var(--muted)] transition group-open/paid:rotate-180"
            >
              ⌄
            </span>
          </summary>

          <div style={BORDER_BOX} className="mt-3 min-w-0 space-y-3">
            {paid.partialCents > 0 ? (
              <p className="px-2 text-xs text-[color:var(--muted)]">
                Incluye {formatEuros(paid.partialCents)} ya{" "}
                {paid.partialCount === 1
                  ? "pagados de 1 pago a medias"
                  : `pagados de ${paid.partialCount} pagos a medias`}
                .
              </p>
            ) : null}
            <ul className="m-0 min-w-0 list-none space-y-3 p-0">
              {paid.rows.map((row, index) => (
                <li key={row.key} className="min-w-0">
                  {index === firstVariableIndex && index > 0 ? (
                    <p className={`mb-3 ${SEPARATOR_CLASS}`}>Gastos variables</p>
                  ) : null}
                  {renderRow(row)}
                </li>
              ))}
            </ul>
          </div>
        </details>
      ) : null}
    </div>
  );
}
