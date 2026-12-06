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

- `/`: redirige a `/household` (Inicio)
- `/household?section=…`: Hogar (`inicio`, `compra`, `tareas`, `inventario`, `guardados`, `ocio`, `dinero`)
- `/budget`: `Budget` (Presupuesto)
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

- La app se abre en Inicio (`/household`); `Budget` (`/budget`) es la pantalla principal de Dinero.
- Tono «vosotros» en todas las pantallas compartidas (la usa una pareja): «Lleváis», «Os quedan», «Añadid». Singular solo en lo personal de quien ha iniciado sesión (nombre, contraseña, login). Detalle en `skills/controlants-design/SKILL.md`.
- La lógica con reglas (ordenar, agrupar, decidir un estado, redactar una frase) va en funciones puras con test en `tests/` (`node --test`), no en el JSX.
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
- Presupuesto: la cifra principal es «Lleváis gastado X € de Y €» (`actualSpent` sobre `adjustedPlannedBudget`); ingresos y balance van plegados en «Ver ingresos y balance». Los filtros empiezan plegados.

## Skills del proyecto

Carga solo la skill que aplique a la tarea:

- `skills/controlants-design/SKILL.md`: diseño, UX, responsive, colores, overflow, branding y componentes visuales.
- `skills/controlants-frontend-patterns/SKILL.md`: patrones React, formularios, modales, API, errores, importes, pagadores y categorías.
- `skills/controlants-budget-domain/SKILL.md`: presupuesto, dashboard, ingresos planificados, pagos fijos/variables y fórmulas sensibles.
- `skills/controlants-evaluacion/SKILL.md`: cómo se evalúa y acepta un cambio (comprobaciones obligatorias, invariantes y criterios de UX/UI). Léela antes de programar y antes de evaluar.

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
- `GET /api/period/` (`current` y `window`: `year`, `month`, `starts_on`, `ends_on`, `by_payday`, `estimated`)
- `GET/PATCH /api/auth/me/`: el PATCH envía `{ first_name, last_name }` y devuelve la sesión (`authenticated`, `user` con `first_name`, `last_name`, `display_name`, `profile`, `family`)
- `GET /api/recurring-payments/`: cada pago trae `due_day` (1–31 o null); Presupuesto lo usa para la fecha de vencimiento
- `GET /api/budget/`: Inicio lee de `recurring[]` los campos `planned_amount`, `paid_amount` (o `spent_amount`), `is_completed` y `payment_status`
- `POST /api/household/receipts/` y `…/receipts/<id>/confirm/`: cada línea nueva puede traer `candidates` (hasta tres `{ id, name }`)
- `GET/PATCH/POST /api/accounts/` (módulo opcional de cuentas)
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
- `statusText` de `buildMonthlyBudgetSummary` ya nace en plural («Os habéis pasado este mes», «Vais dentro del presupuesto», «Presupuesto y pagos al día»); `Budget.jsx` lo pinta tal cual.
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
- Menú de Dinero: `MONEY_NAV` tiene cinco entradas (Resumen, Presupuesto, Gastos, Ingresos, Gastos fijos). Financiaciones, Categorías y Gráficos están en `MONEY_EXTRA`: fuera de las fichas del móvil, se llega por enlaces y por la hoja «Más», y al estar en una aparece delante como sección actual.
- Hogar (`/household?section=…`) pinta su contenido con el sistema `.hui` de `src/household/home-theme.css` (claro/oscuro). Las páginas de finanzas se montan con `<AppShell finance>` dentro de `.tw-zone` y siguen en Tailwind, siempre en oscuro.
- Confirmaciones: `confirmDialog()` de `src/components/confirmDialog.js`, nunca `window.confirm`.
- Hogar funciona sin red en lectura: `src/household/offline.js` guarda la última copia de cada sección, `public/sw.js` cachea el armazón (nunca `/api/`) y `Household.jsx` refresca cada 30 s.
- Añadir rápido (`QuickAdd.jsx`) envía texto libre a `POST /api/household/command/` («Apunta …», «Tarea …»). Cambios en ese vocabulario son transversales con el backend (`household/commands.py`).
- Inicio (`HomeOverview`; reglas en `src/household/homeStatus.js`, estilos en `home-status.css`, tests en `tests/homeStatus.test.js`):
  - Lo primero es una frase de cómo va el mes (`monthSentence`), que lleva a `/budget`. Las cifras son las de `spendingHeadline`; los días, del periodo de `/api/period/` (`periodDays`). Estados: neutral (sin presupuesto), bien, justo y pasado. El estado va en el texto («Vais bien», «Vais justos», «Os habéis pasado»); el color solo acompaña.
  - Regla (`monthStatus`): el ritmo se mide SOLO sobre lo no fijo. `fixedPayments(budget.recurring)` separa lo fijo previsto y lo ya pagado; «justo» si el gasto no fijo no cabe en lo que queda tras los fijos pendientes («… y quedan 820 € de fijos por pagar.»), o si va más de 25 puntos por delante del calendario, o pasa del 90 % yendo por delante. Los fijos de principio de mes no dan la alarma.
  - Lo gastado se muestra en euros enteros y redondeado hacia abajo mientras no se supere el presupuesto (`shownSpent`).
  - «Pendiente» tiene como máximo tres filas (`pendingRows`), una por destino: Tareas (atrasadas y de hoy), Inventario (caducidades y «queda poco») y Compra (lista y sugeridos). Hasta 3 tareas (`CHECK_LIMIT`) se marcan en la propia fila, con «Ver todas las tareas»; con más, fila resumen y plegado «Marcar tareas hechas». Un producto que solo «queda poco» y ya está en la lista no sale también en Inventario. Sin nada: «Todo al día.»
  - Accesos de abajo (`shortcuts`): Inventario si no tiene fila; Tareas solo con recuento. No añadas contadores ni paneles: lo nuevo entra como asunto en `rankIssues`.
  - `Household.jsx` entrega a Inicio y a Resumen `budget`, `budgetFailed` (`/budget/` no respondió; no es lo mismo que no tener presupuesto) y, a Inicio, `period`. El refresco de fondo de 30 s no vuelve a pedir `/budget/` (reutiliza el del mismo periodo); sí se pide al entrar, al volver el foco o la red y tras cada acción (`run`).
- Dinero → Resumen (`MoneyOverview`; reglas en `src/household/moneyOverview.js`, estilos en `money-overview.css`, tests en `tests/moneyOverview.test.js`): la cifra «Lleváis gastado X de Y» sale de `spendingHeadline`, la misma fuente y fórmula que Presupuesto; las líneas de debajo, de `headlineLines` («Os quedan…», «Con los pagos previstos os pasaréis…», «Os habéis pasado…»). «Últimos gastos» solo enseña lo ocurrido hasta hoy; lo que tiene fecha futura va a «Próximos pagos». «Por categoría» compara con lo previsto por categoría (`plannedByCategory`) y enseña seis; el resto, plegado en «Ver todas». Enlaces: cada gasto a su detalle, «Ver evolución y gráficos» a `/dashboard`, «+ Gasto» a `?section=dinero&action=gasto`.
- Nombres de persona: usa siempre `getPersonName` / `getPersonInitials` (`src/utils/payers.js`): `display_name`, nombre completo, nombre de pila y, solo al final, usuario o correo. El nombre se edita en Cuenta con `NameCard` (`PATCH /api/auth/me/`); tras guardar se llama a `syncSession` o, si no llega la sesión entera, a `updateUser` (de `useAuth`), nunca se cierra la sesión.
- Presupuesto: la lista de pagos la ordena `src/utils/budgetList.js` (`groupPayments`) y la pinta `src/components/budget/PaymentGroups.jsx`: «Pendientes» a la vista y «Pagados» plegado, con los filtros entre ambos. Un pago a medias sigue en Pendientes; el total de Pagados incluye lo ya abonado de los pagos a medias. La fecha de vencimiento sale de `due_day` de `/recurring-payments/` (`resolveDueDate`). El héroe enlaza a los pendientes (`#budget-pending-title`). Importes con `formatMoney` / `formatEuros` («1.234,56 €», siempre con separador de miles). Lo que va dentro de `<details>` no hereda `box-sizing`: ponlo a mano (`BORDER_BOX` en `PaymentGroups`).
- Enlace directo a un gasto: `/expenses?gasto=ID&mes=AAAA-MM` coloca Gastos en ese mes y abre su detalle (lo usa «Últimos gastos» de Dinero vía `expenseDetailUrl`). Las filas pulsables de Hogar usan `<Link className="row tap">` con chevron.
- Ticket de compra: «Escanear ticket» en Compra (`ShoppingList.jsx`) sube la foto o el PDF a `POST /api/household/receipts/` (la foto se reduce antes en `receipts.js`), y `ReceiptSheet.jsx` revisa la propuesta y confirma en `…/receipts/<id>/confirm/`. La lógica pura está en `receiptHelpers.js`. Los tickets leídos y sin guardar (también los enviados por Telegram) aparecen como «Ticket sin guardar». El contrato es transversal con `household/receipts.py` del backend.
- Precios: cada producto trae `prices` (`stores` con el último precio por tienda, del más barato al más caro, y `change`, el % de cambio apreciable). Píntalos con `priceText` y `priceChange` de `receiptHelpers.js`; no añadas pantallas para esto.
- Categoría propuesta: `suggestCategory(description)` (`src/services/categorySuggestion.js`) devuelve la categoría del último gasto con esa descripción. Úsala al salir del campo de descripción y nunca pises una categoría ya elegida.
- Compra por secciones: la lista se agrupa con `groupBySection` según `storeSections` (`products.js`), en el orden en que se recorre el súper. Los pasillos escritos a mano antes de existir las secciones caen en la suya solo al agrupar (alias); el dato del producto no se toca.
- Ticket, posible duplicado: una línea nueva con `candidates` pregunta «¿Es el mismo que…?» (`lineCandidates`, `linkCandidate`, `unlinkCandidate`, `keepAsNew`, `pickProduct` en `receiptHelpers.js`; estilos en `shopping.css`). `match: "chosen"` marca lo elegido a mano y solo existe en pantalla.
- Sugeridos: los productos con `rhythm` y sin `wanted` salen en Compra dentro de `<details className="suggested">` (`suggestions` y `rhythmText` en `products.js`). Con stock se pregunta «¿Queda?» (Queda → `checked_on` de hoy; Se acabó → stock 0 y a la lista); sin stock se ofrece «Añadir». Nunca se cambia nada sin un toque.
- Dinero → Resumen muestra «Quién ha pagado» cuando hay más de un pagador en el periodo. Es informativo: la familia hace pozo común y no se calculan deudas.
- Cuentas (opcional, apagado por defecto): se activa y gestiona en Cuenta (`AccountsCard`, `GET/PATCH/POST /api/accounts/`). Activo, Dinero → Resumen muestra el panel «Cuentas». Ningún formulario pide la cuenta: el backend asigna la de quien paga o cobra.
- Estilos: la base (`.hui`, tokens, `.meter`, listas, botones) vive en `home-theme.css`; `home-status.css`, `money-overview.css`, `shopping.css` y `saved.css` solo añaden lo propio de su pantalla, bajo `@scope (.hui)` y con selectores que no empatan con los de la base.
- Comprobación visual sin instalar dependencias: ver `docs/PREVIEW_HOGAR.md`. La vista previa usa el `utils/payers` real (ya no hay sustituto) y un `/budget/` de ejemplo en `tools/preview/stubs/data.js`.

## Deuda conocida

- Las páginas de finanzas siguen el tono de la app gracias a una capa de traducción en `home-theme.css`; siguen pendientes de migrar a `.hui`.
- Los avisos en el dispositivo solo saltan con la app abierta; con la app cerrada llegan por Telegram (no hay Web Push).
- Las colecciones de Guardados siguen fijas en el código (`Saved.jsx` y `household/saved.py`).

- `BudgetItem.jsx` sigue con colores Tailwind fijos (no usa los tokens del tema).
- Presupuesto deja los filtros debajo de la lista de pendientes; falta probarlo en Safari de iOS.
- Con periodo por nómina, el vencimiento de un pago fijo que calcula el frontend (`due_day` dentro del periodo) puede no coincidir con la fecha con que el backend genera el gasto.
- `Budget.jsx` concentra demasiada responsabilidad.
- Normalización de categorías aparece en varias pantallas; preferir helpers compartidos.
- Hay tests de utilidades con Node y tests de Copilot con Vitest (`npm test`).
- Nilo conserva hasta 10 consultas solo en memoria; cambia de conversación al cambiar usuario, familia o periodo.
- Nilo solo usa IA tras un 409 `ai_consent_required` y el botón explícito de reintento, que envía `allow_ai: true`. El historial no se envía al proveedor.
- `README.md` sigue siendo escaso para el producto real.
