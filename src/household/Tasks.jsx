import { useState } from "react";
import { add, edit, remove } from "./service";
import { confirmDialog } from "../components/confirmDialog";
import HomeIcon from "./HomeIcon";
import QuickAdd from "./QuickAdd";
import Sheet from "./Sheet";
import { agendaGroup, agendaOrder as order, whenLabel } from "./taskDates";

const states = { open: "Pendiente", waiting: "En espera", done: "Hecha" };
const repeats = {
  "": "No se repite",
  daily: "Cada día",
  weekly: "Cada semana",
  monthly: "Cada mes",
  yearly: "Cada año",
};
const filters = [
  ["open", "Pendientes"],
  ["mine", "Mías"],
  ["done", "Hechas"],
];

function localTime(value) {
  if (!value) return "";
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
function TaskSheet({ task, members, products = [], run, onClose }) {
  const [frozen, setFrozen] = useState("");
  const freezer = products.filter((p) => p.location === "freezer" && p.stock > 0);
  async function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const data = {
      title: values.title.trim(),
      notes: values.notes.trim(),
      assignee: values.assignee ? Number(values.assignee) : null,
      state: values.state || "open",
      remind_at: values.time ? new Date(values.time).toISOString() : null,
      repeat: frozen ? "" : values.repeat,
    };
    if (!task && frozen) {
      data.frozen_product = Number(frozen);
      data.portions = Number(values.portions);
    }
    const ok = await run(() =>
      task ? edit("tasks", task.id, data) : add("tasks", data),
    );
    if (ok) onClose();
  }
  async function destroy() {
    const sure = await confirmDialog("No se puede deshacer.", {
      title: "¿Eliminar «" + task.title + "»?",
      danger: true,
    });
    if (sure && (await run(() => remove("tasks", task.id), "Tarea eliminada")))
      onClose();
  }
  return (
    <Sheet title={task ? "Editar tarea" : "Nueva tarea"} onClose={onClose}>
      <form className="home-form" onSubmit={submit}>
        <label className="wide">
          Tarea
          <input name="title" defaultValue={task?.title} maxLength="200" required autoFocus={!task} />
        </label>
        <label>
          Responsable
          <select aria-label="Responsable" name="assignee" defaultValue={task?.assignee ?? ""}>
            <option value="">Sin asignar</option>
            {members.map((m) => (
              <option value={m.id} key={m.id}>
                {m.display_name || m.username}
              </option>
            ))}
          </select>
        </label>
        <label>
          Avisar el día y hora
          <input type="datetime-local" name="time" defaultValue={localTime(task?.remind_at)} />
        </label>
        {!(task?.frozen_product || frozen) && (
          <label>
            Repetir
            <select aria-label="Repetir" name="repeat" defaultValue={task?.repeat ?? ""}>
              {Object.entries(repeats).map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
        {task && (
          <label>
            Estado
            <select aria-label="Estado" name="state" defaultValue={task.state}>
              {Object.entries(states).map(([v, n]) => (
                <option key={v} value={v}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        )}
        {!task && freezer.length > 0 && (
          <label>
            Al completar
            <select aria-label="Al completar" value={frozen} onChange={(e) => setFrozen(e.target.value)}>
              <option value="">Solo marcar como hecha</option>
              {freezer.map((p) => (
                <option key={p.id} value={p.id}>
                  Pasar {p.name} a la nevera
                </option>
              ))}
            </select>
          </label>
        )}
        {frozen && (
          <label>
            Unidades a trasladar
            <input
              name="portions"
              type="number"
              min="1"
              defaultValue="1"
              max={products.find((p) => p.id === Number(frozen))?.stock}
              required
            />
          </label>
        )}
        <label className="wide">
          Notas
          <textarea name="notes" defaultValue={task?.notes} maxLength="1000" placeholder="Opcional" />
        </label>
        <div className="sheet-foot wide">
          {task ? (
            <button type="button" className="btn danger" onClick={destroy}>
              Eliminar
            </button>
          ) : (
            <span />
          )}
          <button className="btn">{task ? "Guardar cambios" : "Añadir tarea"}</button>
        </div>
      </form>
    </Sheet>
  );
}

export default function Tasks({ tasks, members, products, user, run }) {
  const [filter, setFilter] = useState("open");
  const [editing, setEditing] = useState(null); // tarea, "new" o null
  const filtered = tasks.filter((task) => {
    if (filter === "done") return task.state === "done";
    if (task.state === "done") return false;
    return filter === "open" || task.assignee === user.id;
  });
  const groups = new Map(order.map((name) => [name, []]));
  filtered.forEach((task) =>
    groups.get(filter === "done" ? "Sin fecha" : agendaGroup(task)).push(task),
  );
  groups.forEach((rows) =>
    rows.sort((a, b) => (a.remind_at || "").localeCompare(b.remind_at || "")),
  );
  const name = (id) =>
    members.find((m) => m.id === id)?.display_name || "Sin asignar";

  return (
    <>
      <QuickAdd
        label="Añadir tarea"
        placeholder="Mañana a las 9 sacar la basura"
        onSubmit={(text) =>
          run(async () => (await add("command", { message: "Tarea " + text })).reply)
        }
      />
      <p className="hint">
        Puedes decir cuándo: «el viernes por la tarde», «en 2 horas» o «cada martes».
      </p>
      <div className="between">
        <div className="segmented" role="group" aria-label="Mostrar">
          {filters.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={value === filter} onClick={() => setFilter(value)}>
              {label}
            </button>
          ))}
        </div>
        <button type="button" className="ghost" onClick={() => setEditing("new")}>
          <HomeIcon name="plus" />
          Con detalle
        </button>
      </div>
      {!filtered.length && (
        <div className="list">
          <p className="empty">
            {filter === "done" ? "Todavía no hay tareas hechas." : "Todo al día."}
          </p>
        </div>
      )}
      {[...groups].map(
        ([group, rows]) =>
          rows.length > 0 && (
            <section key={group}>
              {filter !== "done" && (
                <div className="list-title">
                  <span style={group === "Atrasadas" ? { color: "var(--red)" } : undefined}>{group}</span>
                  <span>{rows.length}</span>
                </div>
              )}
              <ul className="list">
                {rows.map((t) => (
                  <li className={"row" + (t.state === "done" ? " done" : "")} key={t.id}>
                    <button
                      type="button"
                      className="check"
                      aria-pressed={t.state === "done"}
                      aria-label={(t.state === "done" ? "Reabrir: " : "Marcar como hecha: ") + t.title}
                      onClick={() =>
                        run(
                          () => edit("tasks", t.id, { state: t.state === "done" ? "open" : "done" }),
                          t.state === "done" ? "Tarea reabierta" : t.repeat ? "Hecha · programada la siguiente" : "Hecha",
                        )
                      }
                    >
                      <i>
                        <HomeIcon name="tick" />
                      </i>
                    </button>
                    <button type="button" className="row-main" onClick={() => setEditing(t)}>
                      <strong>{t.title}</strong>
                      <small>
                        {[
                          name(t.assignee),
                          t.remind_at && whenLabel(t.remind_at),
                          t.repeat && repeats[t.repeat].toLowerCase(),
                          t.state === "waiting" && "en espera",
                          t.accepted_at && t.state === "open" && "aceptada",
                          t.frozen_product &&
                            "a la nevera: " + t.portions + " " + (products.find((p) => p.id === t.frozen_product)?.name || ""),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </button>
                    {t.repeat && <HomeIcon name="repeat" className="icon" />}
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
      {editing && (
        <TaskSheet
          task={editing === "new" ? null : tasks.find((t) => t.id === editing.id) || editing}
          members={members}
          products={products}
          run={run}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
