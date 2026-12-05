// Vista previa de Hogar con datos de ejemplo, sin backend ni Tailwind.
// Uso: node tools/preview/build.mjs  (necesita esbuild, react y react-dom accesibles; ver docs/PREVIEW_HOGAR.md)
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const { build } = require(process.env.ESBUILD || "esbuild");
import path from "node:path";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, "../../src"), S = path.join(HERE, "stubs"), OUT = process.env.PREVIEW_OUT || "/tmp/controlants-preview";
const map = [
  [/^react-router-dom$/, S + "/router.jsx"],
  [/services\/api$/, S + "/api.js"], [/services\/familyMembers$/, S + "/misc.js"], [/services\/categories$/, S + "/misc.js"],
  [/hooks\/useAuth$/, S + "/misc.js"], [/utils\/payers$/, S + "/misc.js"], [/copilot\/components\/FloatingCopilot$/, S + "/misc.js"],
];
await build({
  entryPoints: [path.join(HERE, "entry.jsx")], bundle: true, outfile: path.join(OUT, "app.js"), jsx: "automatic", loader: { ".js": "jsx" },
  nodePaths: (process.env.NODE_PATH || "").split(path.delimiter).filter(Boolean), define: { "process.env.NODE_ENV": '"development"' }, logLevel: "warning",
  plugins: [{ name: "alias", setup(b) {
    b.onResolve({ filter: /.*/ }, (a) => {
      if (a.path.startsWith("@src/")) return { path: SRC + a.path.slice(4) + ".jsx" };
      for (const [re, to] of map) if (re.test(a.path)) return { path: to };
      return null;
    });
  } }],
});

import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
// Con file:// las rutas absolutas no resuelven: el icono se sirve junto al HTML.
writeFileSync(path.join(OUT, "app.js"), readFileSync(path.join(OUT, "app.js"), "utf8").replaceAll('"/controlants-icon.svg"', '"controlants-icon.svg"'));
copyFileSync(path.resolve(HERE, "../../public/controlants-icon.svg"), path.join(OUT, "controlants-icon.svg"));
writeFileSync(path.join(OUT, "index.html"), '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="app.css"><style>html,body{margin:0}*,*::before,*::after{box-sizing:border-box}</style></head><body><div id="root"></div><script src="app.js"></script></body></html>');
console.log("Vista previa en " + path.join(OUT, "index.html") + "#/household?section=compra");
