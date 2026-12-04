import { useState } from "react";
import { add, edit } from "./service";

const locations = {
  pantry: "Despensa",
  fridge: "Nevera",
  freezer: "Congelador",
};
const locationOptions = Object.entries(locations).map(([v, name]) => (
  <option key={v} value={v}>
    {name}
  </option>
));

export default function Pantry({ products, shopping = false, run }) {
  const [editing, setEditing] = useState(null);
  const [zone, setZone] = useState("");
  const field = shopping ? "wanted" : "stock";
  const displayed = shopping
    ? products.filter((p) => p.wanted > 0)
    : products.filter((p) => !zone || zone === p.location);
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const name = values.name.trim();
    const existing = products.find(
      (p) =>
        p.name.toLocaleLowerCase() === name.toLocaleLowerCase() &&
        p.location === values.location,
    );
    const quantity = Number(values.quantity);
    const ok = await run(() =>
      existing
        ? edit("products", existing.id, {
            [field]: existing[field] + quantity,
            version: existing.version,
          })
        : add("products", {
            name,
            location: values.location,
            unit: values.unit.trim(),
            [field]: quantity,
          }),
    );
    if (ok) form.reset();
  }
  return (
    <article>
      <h2>{shopping ? "Lista de la compra" : "Inventario"}</h2>
      <form onSubmit={submit} className="home-form">
        <label>
          Producto
          <input name="name" list="known-products" maxLength="100" required />
        </label>
        <datalist id="known-products">
          {[...new Set(products.map((p) => p.name))].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </datalist>
        <label>
          Cantidad a añadir
          <input
            name="quantity"
            type="number"
            defaultValue="1"
            min="1"
            max="1000000"
            required
          />
        </label>
        <label>
          Unidad para producto nuevo
          <input name="unit" defaultValue="unidades" maxLength="20" required />
        </label>
        <label>
          Ubicación
          <select aria-label="Ubicación" name="location">
            {locationOptions}
          </select>
        </label>
        <button>Añadir {shopping ? "a la lista" : "al inventario"}</button>
      </form>
      {!shopping && (
        <div className="filters">
          {[["", "Todo"], ...Object.entries(locations)].map(
            ([value, label]) => (
              <button
                key={value}
                className={"chip " + (value === zone ? "on" : "")}
                aria-pressed={value === zone}
                onClick={() => setZone(value)}
              >
                {label}
              </button>
            ),
          )}
        </div>
      )}
      {!displayed.length && (
        <p>
          {shopping
            ? "La lista está vacía."
            : "No hay productos en esta vista."}
        </p>
      )}
      <ul>
        {displayed.map((p) => (
          <li key={p.id}>
            <div>
              <strong>{p.name}</strong>
              <small>
                {locations[p.location]} · {p.stock} {p.unit} en casa ·{" "}
                {p.wanted} por comprar
              </small>
            </div>
            <div className="home-actions">
              <button
                onClick={() => setEditing(editing === p.id ? null : p.id)}
              >
                Editar
              </button>
              {!shopping && (
                <button
                  onClick={() =>
                    run(() =>
                      edit("products", p.id, {
                        stock: 0,
                        wanted: Math.max(1, p.wanted),
                        version: p.version,
                      }),
                    )
                  }
                >
                  Se ha acabado
                </button>
              )}
              {shopping && (
                <button
                  onClick={() =>
                    run(() =>
                      edit("products", p.id, { wanted: 0, version: p.version }),
                    )
                  }
                >
                  Quitar de la lista
                </button>
              )}
            </div>
            {editing === p.id && (
              <form
                className="home-form"
                key={p.version}
                onSubmit={async (e) => {
                  e.preventDefault();
                  const v = Object.fromEntries(new FormData(e.currentTarget));
                  if (
                    await run(() =>
                      edit("products", p.id, {
                        name: v.name,
                        unit: v.unit,
                        location: v.location,
                        stock: Number(v.stock),
                        wanted: Number(v.wanted),
                        version: p.version,
                      }),
                    )
                  )
                    setEditing(null);
                }}
              >
                <label>
                  Nombre
                  <input
                    name="name"
                    defaultValue={p.name}
                    required
                    maxLength="100"
                  />
                </label>
                <label>
                  Unidad
                  <input
                    name="unit"
                    defaultValue={p.unit}
                    required
                    maxLength="20"
                  />
                </label>
                <label>
                  Ubicación
                  <select
                    aria-label="Ubicación"
                    name="location"
                    defaultValue={p.location}
                  >
                    {locationOptions}
                  </select>
                </label>
                <label>
                  En casa
                  <input
                    name="stock"
                    type="number"
                    defaultValue={p.stock}
                    min="0"
                    max="1000000"
                    required
                  />
                </label>
                <label>
                  Por comprar
                  <input
                    name="wanted"
                    type="number"
                    defaultValue={p.wanted}
                    min="0"
                    max="1000000"
                    required
                  />
                </label>
                <button>Guardar producto</button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </article>
  );
}
