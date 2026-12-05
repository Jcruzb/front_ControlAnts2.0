import { add, edit, remove } from "./service";
import { confirmDialog } from "../components/confirmDialog";
import Sheet from "./Sheet";
import { locations } from "./products";

/** Alta y edición de un producto. `product` vacío crea uno nuevo. */
export default function ProductSheet({ product, shopping = false, aisles = [], run, onClose }) {
  async function submit(event) {
    event.preventDefault();
    const v = Object.fromEntries(new FormData(event.currentTarget));
    const body = {
      name: v.name.trim(),
      unit: v.unit.trim() || "unidades",
      location: v.location,
      aisle: v.aisle.trim(),
      stock: Number(v.stock || 0),
      wanted: Number(v.wanted || 0),
      min_stock: Number(v.min_stock || 0),
      expires_on: v.expires_on || null,
    };
    const ok = await run(() =>
      product
        ? edit("products", product.id, { ...body, version: product.version })
        : add("products", body),
    );
    if (ok) onClose();
  }
  async function destroy() {
    const sure = await confirmDialog(
      "Se quitará del inventario y de la lista. No se puede deshacer.",
      { title: "¿Eliminar " + product.name + "?", danger: true },
    );
    if (sure && (await run(() => remove("products", product.id), "Producto eliminado")))
      onClose();
  }
  return (
    <Sheet title={product ? "Editar producto" : "Nuevo producto"} onClose={onClose}>
      <form className="home-form" key={product?.version} onSubmit={submit}>
        <label className="wide">
          Nombre
          <input name="name" defaultValue={product?.name} required maxLength="100" autoFocus={!product} />
        </label>
        <label>
          Por comprar
          <input name="wanted" type="number" min="0" max="1000000" defaultValue={product?.wanted ?? (shopping ? 1 : 0)} />
        </label>
        <label>
          En casa
          <input name="stock" type="number" min="0" max="1000000" defaultValue={product?.stock ?? (shopping ? 0 : 1)} />
        </label>
        <label>
          Unidad
          <input name="unit" defaultValue={product?.unit ?? "unidades"} maxLength="20" />
        </label>
        <label>
          Ubicación
          <select aria-label="Ubicación" name="location" defaultValue={product?.location ?? "pantry"}>
            {Object.entries(locations).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Pasillo o tienda
          <input name="aisle" list="known-aisles" defaultValue={product?.aisle} maxLength="40" placeholder="Opcional" />
        </label>
        <datalist id="known-aisles">
          {aisles.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </datalist>
        <label>
          Avisar si quedan menos de
          <input name="min_stock" type="number" min="0" max="1000000" defaultValue={product?.min_stock ?? 0} />
        </label>
        <label>
          Caduca el
          <input name="expires_on" type="date" defaultValue={product?.expires_on ?? ""} />
        </label>
        <div className="sheet-foot wide">
          {product ? (
            <button type="button" className="btn danger" onClick={destroy}>
              Eliminar
            </button>
          ) : (
            <span />
          )}
          <button className="btn">{product ? "Guardar" : "Añadir"}</button>
        </div>
      </form>
    </Sheet>
  );
}
