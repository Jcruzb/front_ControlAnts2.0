import { useState } from "react";
import { add, edit, remove } from "./service";
import { confirmDialog } from "../components/confirmDialog";
import HomeIcon from "./HomeIcon";
import QuickAdd from "./QuickAdd";

const kinds = { film: "Película", series: "Serie", other: "Otro" };

export default function Watchlist({ entries, run }) {
  const [watched, setWatched] = useState(false);
  const [kind, setKind] = useState("film");
  const displayed = entries.filter((row) => row.watched === watched);
  async function destroy(row) {
    const sure = await confirmDialog("Se quitará de la lista del hogar.", {
      title: "¿Eliminar «" + row.title + "»?",
      danger: true,
    });
    if (sure) run(() => remove("watchlist", row.id), "Eliminado");
  }
  return (
    <>
      <QuickAdd
        label="Título"
        placeholder="Añadir película o serie"
        maxLength={200}
        onSubmit={(title) => run(() => add("watchlist", { title, kind }), "Guardado en Qué ver")}
      />
      <div className="between">
        <div className="segmented" role="group" aria-label="Tipo">
          {Object.entries(kinds).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={kind === value} onClick={() => setKind(value)}>
              {label}
            </button>
          ))}
        </div>
        <div className="segmented" role="group" aria-label="Mostrar">
          <button type="button" aria-pressed={!watched} onClick={() => setWatched(false)}>
            Por ver
          </button>
          <button type="button" aria-pressed={watched} onClick={() => setWatched(true)}>
            Vistos
          </button>
        </div>
      </div>
      {!displayed.length && (
        <div className="list">
          <p className="empty">No hay títulos en esta lista.</p>
        </div>
      )}
      <ul className="list">
        {displayed.map((row) => (
          <li className={"row" + (row.watched ? " done" : "")} key={row.id}>
            <button
              type="button"
              className="check"
              aria-pressed={row.watched}
              aria-label={(row.watched ? "Volver a pendientes: " : "Marcar como visto: ") + row.title}
              onClick={() => run(() => edit("watchlist", row.id, { watched: !row.watched }), row.watched ? "De vuelta a Por ver" : "Visto")}
            >
              <i>
                <HomeIcon name="tick" />
              </i>
            </button>
            <div className="text">
              <strong>{row.title}</strong>
              <small>
                {kinds[row.kind]}
                {row.recommended_by && " · Recomendado por " + row.recommended_by}
              </small>
            </div>
            <button type="button" className="icon-btn danger" aria-label={"Eliminar " + row.title} onClick={() => destroy(row)}>
              <HomeIcon name="trash" />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
