# Vista previa de Hogar sin backend

`tools/preview/` monta las pantallas de Hogar y el marco común con datos de ejemplo (`stubs/data.js`) y sustitutos de la API, la sesión y el router. Sirve para revisar diseño, claro/oscuro y flujos sin PostgreSQL ni Django. Las páginas de finanzas aparecen como un marcador: dependen de Tailwind y se prueban con `npm run dev`.

```bash
npm install            # aporta react y react-dom; esbuild llega con vite
node tools/preview/build.mjs
# abre /tmp/controlants-preview/index.html#/household?section=compra

# capturas (opcional, requiere Playwright para Python)
python3 tools/preview/shot.py "compra|/household?section=compra|390|844|light" "tareas|/household?section=tareas|1280|800|dark"
```

Variables: `PREVIEW_OUT` cambia la carpeta de salida, `ESBUILD` apunta a otro esbuild y `NODE_PATH` a otros `node_modules`.

No sustituye a `npm run lint`, `npm test` ni `npm run build`.
