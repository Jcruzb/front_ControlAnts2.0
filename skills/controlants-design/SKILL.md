---
name: controlants-design
description: Use this skill for ControlAnts frontend tasks involving UI/UX, responsive layout, Tailwind styling, colors, branding assets, overflow fixes, cards, tooltips, modals, sheets, dashboard visuals, and mobile-first design.
---

# ControlAnts Design Skill

## Intent

Keep ControlAnts visually consistent, Apple-style, mobile-first, and free of horizontal overflow. Use this when changing layout, visual hierarchy, cards, tooltips, modals, filters, branding, or responsive behavior.

## One shell, two styling zones

- `src/app/AppShell.jsx` frames every private page: sidebar on desktop, tab bar (Inicio, Compra, Tareas, Dinero, Más) under 900px. Do not add another navbar.
- **Hogar** uses the `.hui` system in `src/household/home-theme.css` (plain CSS under `@scope (.hui)`, light and dark through `data-tone` on `.app-shell`). New household UI must use it, not Tailwind.
- **Finanzas** pages render inside `.tw-zone` with Tailwind and the dark palette below. `AppShell finance` forces the dark tone there until those pages get a light theme.
- Element styles of `.hui` must never leak into `.tw-zone`: keep new global-looking rules inside the `@scope`.

## Hogar tokens (`.app-shell`)

- Surfaces: `--bg`, `--surface`, `--surface-2`, `--surface-3`; text: `--ink`, `--muted`, `--faint`; hairline: `--line`.
- Accent `--accent` (#007aff light / #0a84ff dark), `--accent-ink` for text links, `--on-accent` for text on accent.
- States: `--green`, `--orange`, `--red`, `--purple`, each with a `-soft` background. Never hardcode hex colors in components.
- Font: system stack (`-apple-system`, SF Pro). Titles bold with tight tracking; no serif.

## Hogar components

- Grouped lists: `ul.list > li.row` with `.check` (round tick), `.row-main` (opens the edit sheet) and `.stepper` (− n +).
- Quick add: `QuickAdd.jsx` (single field + dictation). Prefer it over multi-field forms; details go in a `Sheet`.
- Filters: `.segmented` with `aria-pressed`, never a `<select>`.
- Buttons: `.btn` (primary), `.ghost`, `.btn.danger`, `.icon-btn`; pills: `.pill` + `.ok/.warn/.bad/.info`.
- Dialogs: `Sheet.jsx` (bottom sheet on mobile). Confirmations: `confirmDialog()`; never `window.confirm`.
- Feedback: success as `.toast`, errors as `[role=alert]`, loading as `.skeleton`, offline as `.banner`.
- Minimum touch target 44px; every icon-only button needs `aria-label`.
- Progress bar: `.meter` (+ `.big`, `.over`, `.warn`) lives in `home-theme.css`; screen stylesheets only add their own variants.
- Screen stylesheets (`home-status.css`, `money-overview.css`, `shopping.css`, `saved.css`) stay under `@scope (.hui)`, use only theme tokens and must not tie in specificity with base rules (do not rely on import order).

## Finanzas palette (Tailwind, dark)

Base:

- App background: `#0a0d12` to `#06070a`
- Dense panels/modals: `#0d1117`
- Floating menus: `#11161d`
- Tooltips/popovers: `#111823`
- Standard card: `bg-white/[0.04]`
- Secondary surface: `bg-black/20` or `bg-black/30`
- Soft borders: `border-white/8`, `border-white/10`, `border-white/12`

Text:

- Primary: `text-white`
- Secondary: `text-slate-300`, `text-slate-400`
- Muted: `text-slate-500`
- On emerald buttons: `text-slate-950`

States:

- Primary action: `bg-blue-500`, hover `bg-blue-400`
- Success/income: `bg-emerald-400`, `bg-emerald-500/10`, `text-emerald-300`
- Error/expense: `bg-red-500/10`, `text-red-300`, `border-red-400/20`
- Warning: `bg-amber-500/10`, `text-amber-200`, `border-amber-400/20`

Dashboard category colors:

- `#22c55e`, `#06b6d4`, `#3b82f6`, `#8b5cf6`, `#f97316`, `#ef4444`, `#eab308`, `#14b8a6`

## Responsive Rules

- Design mobile-first for 320-390px; add columns only from `sm:`/`md:` upward.
- Prefer `grid-cols-1` on mobile. Use `sm:grid-cols-2`, `md:grid-cols-3`, etc. only when content fits.
- Every card/list item inside flex/grid should tolerate shrinking: `min-w-0`, `max-w-full`, and text `truncate` or `break-words`.
- Use `w-full`, not `w-screen`, inside app content.
- Avoid fixed widths on mobile. If a fixed desktop width is needed, gate it behind `sm:` or higher.
- Chips and button groups should wrap on mobile unless they are intentionally scrollable.
- Use `overflow-x-auto` only for tables/charts that truly need horizontal scrolling.
- Do not hide a layout bug with global `body { overflow-x: hidden; }` unless all component causes have been ruled out.

## Component Guidance

- Cards: rounded but not huge on small screens; `p-4` mobile, larger padding from `sm:`.
- Modals/sheets: fixed `z-50 inset-0`, `bg-black/40`, bottom sheet on mobile (`rounded-t-2xl`), centered modal on desktop.
- Tooltips: tap/click on mobile, hover/focus on desktop, `button` trigger with `aria-label` and `aria-expanded`.
- Icon buttons: use real buttons, clear accessible labels, and avoid text-only controls where an icon is standard.
- Do not place cards inside cards unless it is a repeated item, modal, or framed tool.

## Branding Assets

Vite public assets are referenced from root:

- `/favicon.svg`
- `/apple-touch-icon.png`
- `/controlants-logo.png`
- `/controlants-icon.svg`
- `/icon-192.png`
- `/icon-512.png`
- `/site.webmanifest`

Use full logo where space allows:

```jsx
<img src="/controlants-logo.png" alt="ControlAnts 2.0" className="h-10 w-auto" />
```

Use icon for compact spaces:

```jsx
<img src="/controlants-icon.svg" alt="ControlAnts" className="h-8 w-8 rounded-xl" />
```

## Validation

For UI changes, run:

- `npm run lint`
- `npm run build`

Manually reason through 320px, 390px, 768px, and desktop widths. For Hogar screens, render them with sample data as described in `docs/PREVIEW_HOGAR.md` and check light and dark.


## Un solo diseño en toda la app (regla permanente)

ControlAnts es una sola app y debe verse como una sola, aunque por dentro tenga módulos o servicios distintos. Antes de crear o tocar cualquier pantalla, comprueba esta lista:

1. **Referencia única.** El sistema visual es el de Hogar: tokens de `.app-shell` y componentes `.hui` de `src/household/home-theme.css`, con estilo sobrio tipo Apple. Una pantalla nueva nace con ese sistema; no se añaden paletas, radios ni tipografías propias.
2. **Mismo tema en todas partes.** La app sigue el modo claro u oscuro elegido (Sistema, Claro, Oscuro). Ninguna pantalla nueva puede fijar un tono.
3. **Cinco pestañas, ni una más.** Inicio, Compra, Tareas, Dinero y Más. Lo nuevo vive como una línea, una fila o un estado dentro de una pantalla existente.
4. **Un número principal por pantalla.** En Presupuesto y en Dinero → Resumen es «Lleváis gastado X € de Y €»; en Inicio, la frase de estado del mes. Lo demás va en segundo plano o plegado (`<details>`).
5. **Mostrar solo cuando hay algo que decir.** Nada de tarjetas vacías ni con ceros; filtros y detalles, plegados por defecto.
6. **Una decisión por toque.** Lo que la app ya sabe se confirma con un botón, nunca con un formulario.
7. **Un solo asistente.** Se llama Nilo y tiene una única entrada en el menú.
8. **Nada dos veces.** Ningún dato ni destino aparece dos veces en la misma pantalla. Si dos asuntos llevan al mismo sitio, comparten fila; si una fila ya resume algo, su detalle no lo repite.
9. **Lo secundario, plegado, no eliminado.** Va en `<details>` o tras un enlace. Excepción: una acción habitual (marcar una tarea de hoy) no debe costar un toque más por plegarla.
10. **Objetivos táctiles de 44 px o más**, también los botones dentro de un campo (el «Enviar» de `QuickAdd`).
11. **El estado no depende solo del color.** Lo dice el texto («Vais justos», «Atrasada»); el color acompaña.

### Tono: «vosotros»

La app la usa una pareja. Todo texto de pantallas compartidas (Inicio, Compra, Tareas, Inventario, Guardados, Dinero, Presupuesto) habla en plural: «Lleváis gastado», «Os quedan», «Os habéis pasado», «Añadid lo que haga falta», «Intentadlo de nuevo».

- Singular solo en lo que es personal de quien ha iniciado sesión: su nombre («Tu nombre»), «Mi cuenta», contraseña, login y registro, permisos.
- Las órdenes de ejemplo para Nilo («Apunta leche») son lo que la persona escribe, no un texto dirigido a ella: se quedan como están. Los textos de Nilo que vienen del backend no se tocan aquí.
- Un texto nuevo nace ya en plural en su origen (función pura o componente); no se traduce después con un mapa.

### Deuda declarada (no ampliar)

Las páginas de finanzas (`src/pages`, `src/components`, `src/copilot`) siguen escritas en Tailwind con colores oscuros fijos (`text-white`, `bg-white/[0.04]`, `border-white/10`…) dentro de `.tw-zone`. Ya siguen el tono de la app: en claro las traduce la capa «Tema claro en las páginas de finanzas» de `home-theme.css`. Esa capa es un puente, no el destino:

- No añadas clases de color fijas nuevas en esas páginas; si tocas un bloque, pásalo a los tokens de `.app-shell` o a `.hui`.
- Si usas una familia de color Tailwind que la capa no traduce, añádela a la capa en el mismo cambio y compruébala en claro y en oscuro.
- No copies ese estilo a pantallas nuevas.
