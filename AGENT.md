# ControlAnts 2.0 Frontend

Guía breve para continuar el desarrollo del frontend. Mantener este archivo corto; el detalle específico vive en `skills/`.

## Proyecto

- App React + Vite + Tailwind para presupuesto familiar, gastos, ingresos, pagos fijos, categorías, dashboard e importación/exportación Excel.
- Backend Django/DRF bajo `/api/`.
- Autenticación con cookies de sesión + CSRF, sin tokens manuales.

## Stack

- React 19
- React Router 7
- Vite
- Tailwind CSS 4
- Axios centralizado
- `xlsx`

## Estructura

- `src/app`: layout y rutas.
- `src/context`: autenticación y mes/año activo.
- `src/hooks`: hooks compartidos.
- `src/services`: API y contratos backend.
- `src/pages`: vistas principales.
- `src/components`: UI, cards, formularios y modales.
- `src/utils`: helpers de dominio.

## Rutas principales

- `/`: `Budget`
- `/dashboard`: `Dashboard`
- `/expenses`: `ExpensesList`
- `/expenses/new`: `AddExpense`
- `/incomes`: `IncomesList`
- `/recurring`: `RecurringPayments`
- `/categories`: `Categories`
- `/account`: `Account`
- `/login`: `Login`
- `/register`: `Register`

## Reglas base

- Mantener `Budget` como pantalla principal.
- Usar `BudgetMonthProvider` como fuente de verdad para `year/month`.
- Usar `src/services/api.js`, `unwrapCollectionResponse` y `getApiErrorMessage`.
- No cambiar endpoints ni contratos sin indicarlo claramente.
- No tocar autenticación salvo que la tarea lo pida.
- Tras mutaciones, refrescar el bloque afectado y evitar estado obsoleto.
- Mantener pagador (`payer`) opcional.
- No asumir una forma única de categoría: puede venir como `category`, `category_name` o `category_detail`.
- Validación mínima antes de cerrar cambios: `npm run lint` y `npm run build`.

## Diseño: regla permanente

- Antes de crear o modificar cualquier pantalla, lee `skills/controlants-design/SKILL.md`, sección «Un solo diseño en toda la app», y cumple su lista. Vale para cualquier módulo nuevo.
- El asistente se llama Nilo y solo tiene una entrada en el menú (`/copilot`).
- Presupuesto: la cifra principal es «Llevas gastado X € de Y €» (`actualSpent` sobre `adjustedPlannedBudget`); ingresos y balance van plegados en «Ver ingresos y balance». Los filtros empiezan plegados.

## Skills del proyecto

Carga solo la skill que aplique a la tarea:

- `skills/controlants-design/SKILL.md`: diseño, UX, responsive, colores, overflow, branding y componentes visuales.
- `skills/controlants-frontend-patterns/SKILL.md`: patrones React, formularios, modales, API, errores, importes, pagadores y categorías.
- `skills/controlants-budget-domain/SKILL.md`: presupuesto, dashboard, ingresos planificados, pagos fijos/variables y fórmulas sensibles.

## Contratos sensibles

- `GET /api/budget/?year=&month=`
- `GET/POST/PATCH/DELETE /api/expenses/`
- `GET/POST/PATCH/DELETE /api/incomes/`
- `GET/POST/PATCH/DELETE /api/categories/`
- `GET/POST/PUT/PATCH/DELETE /api/recurring-payments/`
- `GET/PATCH /api/recurring-payments/:id/month-status/?year=&month=`
- `GET/PATCH /api/planned-expenses/:id/month-status/?year=&month=`
- `GET/PATCH /api/planned-expense-plans/:id/month-status/?year=&month=`
- `GET /api/family/members/`
- `GET /api/income-plans/month/?year=&month=`
- `POST /api/income-plans/:id/confirm/?year=&month=`
- `POST /api/income-plans/:id/adjust/?year=&month=`

## Resumen mensual de Budget

- La cabecera principal muestra `Ingresos`, `Gastos` y `Balance` como resumen
  **previsto**, según el comportamiento incorporado en septiembre de 2026.
- `Ingresos` de la cabecera suma los importes previstos de todos los planes del
  mes, incluidos los ya cobrados. Los ingresos registrados y los previstos aún
  pendientes aparecen como contexto secundario. Crear un plan modifica lo
  previsto; registrar un cobro, incluso excepcional, no modifica esa previsión.
- `Gastos` separa presupuestados y no presupuestados. El importe presupuestado
  conserva el previsto mientras el pago mensual está abierto; si se cierra,
  utiliza lo realmente pagado. Reabrirlo restaura el importe previsto.
- `Balance` de la cabecera es `ingresos previstos - presupuesto ajustado por
  cierres mensuales - gastos no presupuestados`. El texto «Disponible previsto al
  finalizar el mes» identifica esta métrica; no es el balance de caja real.
- En la pestaña `Ingresos`, `Total ingresos` suma los movimientos registrados y
  `Balance real` es `ingresos registrados - gasto real`. Un ingreso puntual o un
  cobro excepcional afecta estas cifras reales sin cambiar los importes previstos.
- `Gasto real` consume `actual_spent` de `/api/budget/`, con `total_spent` como
  fallback compatible; incluye movimientos planificados, fijos y no planificados.
  `unplanned_total` es un desglose de ese gasto: nunca se suma de nuevo al calcular
  el balance real. Los pagos del presupuesto tampoco se descuentan dos veces del
  balance previsto.
- No intercambiar `balance` y `projectedBalance` de `buildMonthlyBudgetSummary`:
  ambos representan conceptos distintos y tienen pruebas de regresión.
- El rojo se reserva para exceso de presupuesto o balance negativo. Los estados
  `covered` y `completed` son positivos y se muestran en verde.

## Periodo de presupuesto

- El mes puede empezar el día 1 o con la primera nómina (lo decide la familia en Cuenta → «Inicio del mes»; backend: `docs/periods.md`). `year/month` siguen siendo la etiqueta del periodo en todos los contratos.
- `BudgetMonthProvider` pide `GET /api/period/` y expone `periodWindow` (`starts_on`, `ends_on`, `by_payday`, `estimated`), `periodRange` («24 dic – 23 ene»), `periodSettings`, `refreshPeriod`, y `currentYear/currentMonth` del periodo en curso. La app se abre en ese periodo, no en el mes natural.
- No calcules límites ni fechas por defecto con el mes natural: usa `usePeriodWindow(year, month)` y `src/utils/period.js` (`dateBounds`, `defaultDateIn`, `isInWindow`). Una nómina (`opens_period`) admite fecha anterior al inicio previsto.
- Para saber a qué periodo cuenta un gasto usa su campo `period` (`AAAA-MM`), no su fecha.
- Tras registrar el cobro de una nómina llama a `refreshPeriod()`: puede mover las fechas del periodo.

## Roles and plan linkage

- `profile.role === "admin"` controls configuration mutations for categories,
  fixed payments and planned definitions. Members keep read access and may
  record real movements, confirm income and update recurring month status.
- Expenses linked to the new planning system send `planned_expense_plan`.
  Legacy rows continue using `planned_expense`; never send both.
- New planned budget rows expose `source: "plan"` and numeric `plan_id`.
- Updating a new plan amount must send `effective_month` with the family month id.
- Monthly completion is an operational action inside the shared payment detail.
  It applies to recurring, legacy planned and versioned planned items, including
  items with no registered movements.
- Closing a monthly payment sets its pending amount to zero while preserving the
  planned amount, paid amount and signed difference. Reopening restores the
  backend-calculated pending amount.

## Marco y navegación

- `src/app/AppShell.jsx` es el único marco de la app privada: barra lateral en escritorio, pestañas (Inicio, Compra, Tareas, Dinero, Más) en móvil. `Navbar` y `HomeShell` ya no existen.
- Hogar (`/household?section=…`) pinta su contenido con el sistema `.hui` de `src/household/home-theme.css` (claro/oscuro). Las páginas de finanzas se montan con `<AppShell finance>` dentro de `.tw-zone` y siguen en Tailwind, siempre en oscuro.
- Confirmaciones: `confirmDialog()` de `src/components/confirmDialog.js`, nunca `window.confirm`.
- Hogar funciona sin red en lectura: `src/household/offline.js` guarda la última copia de cada sección, `public/sw.js` cachea el armazón (nunca `/api/`) y `Household.jsx` refresca cada 30 s.
- Añadir rápido (`QuickAdd.jsx`) envía texto libre a `POST /api/household/command/` («Apunta …», «Tarea …»). Cambios en ese vocabulario son transversales con el backend (`household/commands.py`).
- Enlace directo a un gasto: `/expenses?gasto=ID&mes=AAAA-MM` coloca Gastos en ese mes y abre su detalle (lo usa «Últimos gastos» de Dinero vía `expenseDetailUrl`). Las filas pulsables de Hogar usan `<Link className="row tap">` con chevron.
- Ticket de compra: «Escanear ticket» en Compra (`ShoppingList.jsx`) sube la foto o el PDF a `POST /api/household/receipts/` (la foto se reduce antes en `receipts.js`), y `ReceiptSheet.jsx` revisa la propuesta y confirma en `…/receipts/<id>/confirm/`. La lógica pura está en `receiptHelpers.js`. Los tickets leídos y sin guardar (también los enviados por Telegram) aparecen como «Ticket sin guardar». El contrato es transversal con `household/receipts.py` del backend.
- Precios: cada producto trae `prices` (`stores` con el último precio por tienda, del más barato al más caro, y `change`, el % de cambio apreciable). Píntalos con `priceText` y `priceChange` de `receiptHelpers.js`; no añadas pantallas para esto.
- Categoría propuesta: `suggestCategory(description)` (`src/services/categorySuggestion.js`) devuelve la categoría del último gasto con esa descripción. Úsala al salir del campo de descripción y nunca pises una categoría ya elegida.
- Sugeridos: los productos con `rhythm` y sin `wanted` salen en Compra dentro de `<details className="suggested">` (`suggestions` y `rhythmText` en `products.js`). Con stock se pregunta «¿Queda?» (Queda → `checked_on` de hoy; Se acabó → stock 0 y a la lista); sin stock se ofrece «Añadir». Nunca se cambia nada sin un toque.
- Dinero → Resumen muestra «Quién ha pagado» cuando hay más de un pagador en el periodo. Es informativo: la familia hace pozo común y no se calculan deudas.
- Cuentas (opcional, apagado por defecto): se activa y gestiona en Cuenta (`AccountsCard`, `GET/PATCH/POST /api/accounts/`). Activo, Dinero → Resumen muestra el panel «Cuentas». Ningún formulario pide la cuenta: el backend asigna la de quien paga o cobra.
- Comprobación visual sin instalar dependencias: ver `docs/PREVIEW_HOGAR.md`.

## Deuda conocida

- Las páginas de finanzas siguen el tono de la app gracias a una capa de traducción en `home-theme.css`; siguen pendientes de migrar a `.hui`.
- Los avisos en el dispositivo solo saltan con la app abierta; con la app cerrada llegan por Telegram (no hay Web Push).
- Las colecciones de Guardados siguen fijas en el código (`Saved.jsx` y `household/saved.py`).

- `Budget.jsx` concentra demasiada responsabilidad.
- Normalización de categorías aparece en varias pantallas; preferir helpers compartidos.
- Hay tests de utilidades con Node y tests de Copilot con Vitest (`npm test`).
- Nilo conserva hasta 10 consultas solo en memoria; cambia de conversación al cambiar usuario, familia o periodo.
- Nilo solo usa IA tras un 409 `ai_consent_required` y el botón explícito de reintento, que envía `allow_ai: true`. El historial no se envía al proveedor.
- `README.md` sigue siendo escaso para el producto real.
