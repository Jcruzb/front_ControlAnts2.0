---
name: controlants-frontend-patterns
description: Use this skill for ControlAnts React implementation tasks involving API calls, state/loading/error handling, forms, modals, amount parsing, categories, payers, imports/exports, and shared frontend conventions.
---

# ControlAnts Frontend Patterns Skill

## Data Loading Pattern

Use page-local state unless a shared context already owns the data.

```jsx
const [data, setData] = useState(null);
const [loading, setLoading] = useState(true);
const [error, setError] = useState(null);

useEffect(() => {
  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.get("/endpoint/", { params });
      setData(res);
    } catch (err) {
      setError(getApiErrorMessage(err, "Mensaje amigable"));
    } finally {
      setLoading(false);
    }
  };

  fetchData();
}, [dependencies]);
```

## API Rules

- Use `src/services/api.js` and existing service modules.
- `api` already unwraps `.data`; do not double unwrap unless inspecting a local helper.
- Use `unwrapCollectionResponse` for paginated-or-array responses.
- Use `getApiErrorMessage` for user-facing errors.
- Preserve existing endpoints and payload fields unless the task explicitly changes contracts.
- For month-aware endpoints, use `year/month` from `BudgetMonthProvider`.

## Forms

Keep controlled forms:

```jsx
const [form, setForm] = useState({ field: "" });
const handleChange = (field) => (event) => {
  setForm((current) => ({ ...current, [field]: event.target.value }));
};
```

For amount inputs:

- Keep the input as string while editing.
- Prefer `type="text"` with `inputMode="decimal"` when comma decimals matter.
- Normalize with `parseAmount` / `normalizeDecimalInput` from `src/utils/amounts.js`.
- Send backend amounts as strings with dot decimal, e.g. `amount.toFixed(2)`.

## Modals

Expected modal behavior:

- Fixed overlay with `z-50 inset-0`.
- Dark overlay `bg-black/40`.
- Mobile bottom sheet: `rounded-t-2xl`.
- Desktop centered modal: `sm:rounded-2xl`.
- Do not close during active save unless the component already supports it.
- Show backend errors inside the modal, not only in console.

## Categories

Categories may arrive as:

- `category`
- `category_name`
- `category_detail`

Prefer helpers from `src/utils/categories.js`:

- `buildCategoryMap`
- `getCategoryDisplayName`
- `getCategoryDisplayIcon`
- `getCategoryDisplayColor`

Do not classify an item as `Sin categoría` until these forms and the category map fail.

## Payers

`payer` is optional. If absent, omit it from payload and let backend fallback.

Display name fallback:

1. `name`
2. `full_name`
3. `username`
4. `email`
5. `Pagador #id`

Use `getPayerDisplayName` from `src/utils/payers.js`.

## Nombres de persona

Para cualquier persona (miembro, pagador, usuario de la sesión) usa `getPersonName` y `getPersonInitials` de `src/utils/payers.js`. Orden: `display_name` → nombre completo → nombre de pila → y solo al final `username` o correo. El backend rellena `display_name` con el usuario cuando la persona aún no ha escrito su nombre: en ese caso se prefiere cualquier nombre real disponible. Nunca pintes `username` directamente.

El nombre se edita en Cuenta (`NameCard`, `PATCH /api/auth/me/` con `first_name` y `last_name`). Tras guardar: `syncSession(data)` si llega la sesión completa; si no, `updateUser(cambios)`.

## Lógica en funciones puras

Ordenar, agrupar, decidir un estado o redactar una frase va en un módulo sin React (`homeStatus.js`, `moneyOverview.js`, `budgetList.js`, `products.js`, `receiptHelpers.js`) con su test en `tests/*.test.js` (`node --test`, imports con extensión `.js`). El componente solo pinta el resultado.

- Dinero en céntimos enteros al sumar.
- Toda función que reciba datos guardados tolera `null`, `undefined`, listas vacías y campos ausentes sin lanzar.
- La fecha de hoy y el «ahora» entran como parámetro para poder probar los bordes.
- Los textos nacen en su forma final (plural, «vosotros») en la función; no se traducen después en el componente.

## Excel Import/Export

Reuse:

- `src/components/BulkImportModal.jsx`
- `src/utils/spreadsheet.js`

Keep date/amount parsing centralized where possible. Validate rows before posting.

## Validation

After code changes:

- `npm run lint`
- `npm run build`
