import { useState } from "react";
import { suggestCategory } from "../services/categorySuggestion";
import api from "../services/api";

export default function HomeExpense({ categories, members, user, run, close }) {
  const [review, setReview] = useState(null);
  async function confirm() {
    if (await run(() => api.post("/expenses/", review), "Gasto registrado"))
      close();
  }
  function submit(e) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    setReview({
      ...values,
      category: Number(values.category),
      payer: Number(values.payer),
    });
  }
  const today = new Date();
  const localDate = new Date(
    today.getTime() - today.getTimezoneOffset() * 60000,
  )
    .toISOString()
    .slice(0, 10);
  return (
    <article className="section-panel">
      <h2>{review ? "Confirmar gasto" : "Añadir gasto"}</h2>
      <form hidden={!!review} onSubmit={submit}>
        <div className="home-form">
          <label>
            Comercio o concepto
            <input
              name="description"
              maxLength="255"
              required
              onBlur={async (event) => {
                // Propone la categoría de la última vez; no pisa la que ya se haya elegido.
                const select = event.target.form?.elements.category;
                if (!select || select.value) return;
                const proposed = await suggestCategory(event.target.value);
                if (proposed && !select.value) select.value = String(proposed);
              }}
            />
          </label>
          <label>
            Total (€)
            <input type="number" step=".01" min=".01" name="amount" required />
          </label>
          <label>
            Fecha
            <input type="date" name="date" required defaultValue={localDate} />
          </label>
          <label>
            Categoría
            <select name="category" defaultValue="" required>
              <option value="" disabled>
                Seleccionar
              </option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Quién pagó
            <select name="payer" defaultValue={user.id} required>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.display_name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="buttons">
          <button type="submit" className="btn">
            Revisar gasto
          </button>
          <button type="button" className="ghost" onClick={close}>
            Cancelar
          </button>
        </div>
      </form>
      {review && (
        <>
          <div className="row">
            <div className="text">
              <strong>{review.description}</strong>
              <small>
                {review.date} ·{" "}
                {categories.find((c) => c.id === review.category)?.name} · Pagó{" "}
                {members.find((m) => m.id === review.payer)?.display_name}
              </small>
            </div>
            <b>
              {Number(review.amount).toLocaleString("es-ES", {
                style: "currency",
                currency: "EUR",
              })}
            </b>
          </div>
          <div className="buttons">
            <button className="btn" onClick={confirm}>
              Confirmar gasto
            </button>
            <button className="ghost" onClick={() => setReview(null)}>
              Editar
            </button>
          </div>
        </>
      )}
    </article>
  );
}
