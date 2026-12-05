import { useState } from "react";
import { edit } from "./service";
import HomeIcon from "./HomeIcon";
import ProductSheet from "./ProductSheet";
import { locations, productBadges } from "./products";

const zones = [["", "Todo"], ...Object.entries(locations)];

/** Inventario: qué hay en casa, con aviso de poco stock y caducidad. */
export default function Pantry({ products, run }) {
  const [zone, setZone] = useState("");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null); // producto, "new" o null
  const needle = query.trim().toLocaleLowerCase();
  const displayed = products
    .filter((p) => !zone || zone === p.location)
    .filter((p) => !needle || p.name.toLocaleLowerCase().includes(needle))
    .sort((a, b) => productBadges(b).length - productBadges(a).length || a.name.localeCompare(b.name));
  const aisles = [...new Set(products.map((p) => p.aisle).filter(Boolean))];

  function change(p, delta) {
    const stock = Math.max(0, p.stock + delta);
    const body = { stock, version: p.version };
    // Al acabarse vuelve a la lista (si tiene stock mínimo lo calcula el servidor).
    if (stock === 0 && !p.min_stock) body.wanted = Math.max(1, p.wanted);
    return run(
      () => edit("products", p.id, body),
      stock === 0 ? "Se ha acabado · añadido a la lista" : "",
    );
  }

  return (
    <>
      <div className="between">
        <div className="segmented" role="group" aria-label="Ubicación">
          {zones.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={value === zone} onClick={() => setZone(value)}>
              {label}
            </button>
          ))}
        </div>
        <button type="button" className="btn" onClick={() => setEditing("new")}>
          <HomeIcon name="plus" />
          Producto
        </button>
      </div>
      <input
        type="search"
        aria-label="Buscar en el inventario"
        placeholder="Buscar"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {!displayed.length && (
        <div className="list">
          <p className="empty">
            {products.length ? "No hay productos en esta vista." : "Aún no hay productos en el inventario."}
          </p>
        </div>
      )}
      <ul className="list">
        {displayed.map((p) => (
          <li className="row" key={p.id}>
            <button type="button" className="row-main" onClick={() => setEditing(p)}>
              <strong>{p.name}</strong>
              <small>
                {[locations[p.location], p.unit !== "unidades" && p.unit, p.wanted > 0 && p.wanted + " en la lista"]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
              {productBadges(p).map(([tone, text]) => (
                <span key={text} className={"pill " + tone} style={{ marginTop: 4, marginRight: 4 }}>
                  {text}
                </span>
              ))}
            </button>
            <span className="stepper">
              <button type="button" aria-label={"Una menos de " + p.name} disabled={p.stock === 0} onClick={() => change(p, -1)}>
                −
              </button>
              <output aria-label={"Existencias de " + p.name}>{p.stock}</output>
              <button type="button" aria-label={"Una más de " + p.name} onClick={() => change(p, 1)}>
                +
              </button>
            </span>
          </li>
        ))}
      </ul>
      {editing && (
        <ProductSheet
          product={editing === "new" ? null : products.find((p) => p.id === editing.id) || editing}
          aisles={aisles}
          run={run}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
