import { useEffect, useMemo, useState } from "react";
import { add, edit } from "./service";
import Checkout from "./Checkout";
import HomeIcon from "./HomeIcon";
import ProductSheet from "./ProductSheet";
import QuickAdd from "./QuickAdd";
import { locations } from "./products";

function useCart(scope) {
  const key = "controlants.hogar.carro." + scope;
  const [cart, setCart] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) || {};
    } catch {
      return {};
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(cart));
    } catch {
      /* El carro sigue en memoria. */
    }
  }, [key, cart]);
  return [cart, setCart];
}

/** Lista de la compra: añadir de un tirón, tachar en el súper y cerrar la compra. */
export default function ShoppingList({ products, members, user, run, scope }) {
  // El carro (lo ya cogido) vive en este dispositivo, así funciona sin cobertura.
  const [cart, setCart] = useCart(scope);
  const [editing, setEditing] = useState(null);
  const [paying, setPaying] = useState(false);
  const wanted = useMemo(() => products.filter((p) => p.wanted > 0), [products]);
  const picked = wanted.filter((p) => Number(cart[p.id]) > 0);
  const groups = useMemo(() => {
    const map = new Map();
    [...wanted]
      .sort((a, b) => (a.aisle || "￿").localeCompare(b.aisle || "￿") || a.name.localeCompare(b.name))
      .forEach((p) => {
        const name = p.aisle || "";
        map.set(name, [...(map.get(name) || []), p]);
      });
    return [...map];
  }, [wanted]);
  const aisles = [...new Set(products.map((p) => p.aisle).filter(Boolean))];
  const quantities = Object.fromEntries(picked.map((p) => [p.id, cart[p.id]]));

  const toggle = (p) =>
    setCart((current) => {
      const next = { ...current };
      if (Number(next[p.id]) > 0) delete next[p.id];
      else next[p.id] = p.wanted;
      return next;
    });
  const change = (p, delta) =>
    run(() =>
      edit("products", p.id, {
        wanted: Math.max(0, p.wanted + delta),
        version: p.version,
      }),
      p.wanted + delta <= 0 ? "Quitado de la lista" : "",
    );

  return (
    <>
      <QuickAdd
        label="Añadir a la lista"
        placeholder="Leche, 2 pan y huevos"
        onSubmit={(text) =>
          run(async () => (await add("command", { message: "Apunta " + text })).reply)
        }
      />
      <p className="hint">
        Escribe o dicta varios productos a la vez. La cantidad es opcional.
      </p>

      {!wanted.length && (
        <div className="list">
          <p className="empty">La lista está vacía. Añade lo que haga falta arriba.</p>
        </div>
      )}
      {groups.map(([aisle, rows]) => (
        <section key={aisle || "sin-pasillo"}>
          {(aisle || groups.length > 1) && (
            <div className="list-title">{aisle || "Otros"}</div>
          )}
          <ul className="list">
            {rows.map((p) => {
              const inCart = Number(cart[p.id]) > 0;
              return (
                <li className={"row" + (inCart ? " done" : "")} key={p.id}>
                  <button
                    type="button"
                    className="check green"
                    aria-pressed={inCart}
                    aria-label={(inCart ? "Sacar del carro " : "Ya lo tengo: ") + p.name}
                    onClick={() => toggle(p)}
                  >
                    <i>
                      <HomeIcon name="tick" />
                    </i>
                  </button>
                  <button type="button" className="row-main" onClick={() => setEditing(p)}>
                    <strong>{p.name}</strong>
                    <small>
                      {[locations[p.location], p.unit !== "unidades" && p.unit, p.stock > 0 && p.stock + " en casa"]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </button>
                  <span className="stepper">
                    <button type="button" aria-label={"Una menos de " + p.name} onClick={() => change(p, -1)}>
                      −
                    </button>
                    <output aria-label={"Cantidad de " + p.name}>{p.wanted}</output>
                    <button type="button" aria-label={"Una más de " + p.name} onClick={() => change(p, 1)}>
                      +
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {picked.length > 0 && !paying && (
        <div className="cartbar">
          <span>
            {picked.length} de {wanted.length} en el carro
          </span>
          <button type="button" className="btn" onClick={() => setPaying(true)}>
            Terminar compra
          </button>
        </div>
      )}
      {(paying || !picked.length) && (
        <Checkout
          products={products}
          members={members}
          user={user}
          run={run}
          scope={scope}
          embedded
          quantities={paying ? quantities : undefined}
          onDone={() => {
            setCart({});
            setPaying(false);
          }}
          onCancel={paying ? () => setPaying(false) : undefined}
        />
      )}
      {editing && (
        <ProductSheet
          product={products.find((p) => p.id === editing.id) || editing}
          shopping
          aisles={aisles}
          run={run}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
