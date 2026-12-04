import { useState } from "react";
import { add, edit } from "./service";

const kinds = { film: "Película", series: "Serie", other: "Otro" };
export default function Watchlist({ entries, run }) {
  const [watched, setWatched] = useState(false);
  const displayed = entries.filter((row) => row.watched === watched);
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    if (await run(() => add("watchlist", values))) form.reset();
  }
  return (
    <article>
      <h2>Qué ver</h2>
      <form className="home-form" onSubmit={submit}>
        <label>
          Título
          <input name="title" required maxLength="200" />
        </label>
        <label>
          Tipo
          <select aria-label="Tipo" name="kind">
            {Object.entries(kinds).map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label>
          Quién lo recomendó
          <input name="recommended_by" maxLength="100" />
        </label>
        <button>Guardar título</button>
      </form>
      <label>
        Mostrar
        <select
          aria-label="Mostrar"
          value={watched ? "seen" : "pending"}
          onChange={(e) => setWatched(e.target.value === "seen")}
        >
          <option value="pending">Por ver</option>
          <option value="seen">Vistos</option>
        </select>
      </label>
      {!displayed.length && <p>No hay títulos en esta lista.</p>}
      <ul>
        {displayed.map((row) => (
          <li key={row.id}>
            <div>
              <strong>{row.title}</strong>
              <small>
                {kinds[row.kind]}
                {row.recommended_by &&
                  " · Recomendado por " + row.recommended_by}
              </small>
            </div>
            <button
              onClick={() =>
                run(() => edit("watchlist", row.id, { watched: !row.watched }))
              }
            >
              {watched ? "Volver a pendientes" : "Marcar como visto"}
            </button>
          </li>
        ))}
      </ul>
    </article>
  );
}
