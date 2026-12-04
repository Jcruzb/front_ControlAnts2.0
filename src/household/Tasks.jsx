import { useState } from "react";
import { add, edit } from "./service";

const states = { open: "Pendiente", waiting: "En espera", done: "Hecha" };
function localTime(value) {
  if (!value) return "";
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

function TaskForm({ task, members, products = [], run, onSaved }) {
  const [frozen, setFrozen] = useState("");
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const data = {
      title: values.title.trim(),
      assignee: values.assignee ? Number(values.assignee) : null,
      state: values.state || "open",
      remind_at: values.time ? new Date(values.time).toISOString() : null,
    };
    if (!task && frozen) {
      data.frozen_product = Number(frozen);
      data.portions = Number(values.portions);
    }
    const ok = await run(() =>
      task ? edit("tasks", task.id, data) : add("tasks", data),
    );
    if (ok) {
      form.reset();
      setFrozen("");
      onSaved?.();
    }
  }
  return (
    <form className="home-form" onSubmit={submit}>
      <label>
        Tarea
        <input
          name="title"
          defaultValue={task?.title}
          maxLength="200"
          required
        />
      </label>
      <label>
        Responsable
        <select
          aria-label="Responsable"
          name="assignee"
          defaultValue={task?.assignee ?? ""}
        >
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
        <input
          type="datetime-local"
          name="time"
          defaultValue={localTime(task?.remind_at)}
        />
      </label>
      {!task &&
        products.some((p) => p.location === "freezer" && p.stock > 0) && (
          <label>
            Al completar
            <select
              aria-label="Al completar"
              value={frozen}
              onChange={(e) => setFrozen(e.target.value)}
            >
              <option value="">Solo marcar como hecha</option>
              {products
                .filter((p) => p.location === "freezer" && p.stock > 0)
                .map((p) => (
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
      <button>{task ? "Guardar cambios" : "Añadir tarea"}</button>
    </form>
  );
}

export default function Tasks({ tasks, members, products, user, run }) {
  const [filter, setFilter] = useState("open");
  const [editing, setEditing] = useState(null);
  const filtered = tasks.filter((task) => {
    if (filter === "done") return task.state === "done";
    if (task.state === "done") return false;
    return (
      filter === "open" ||
      (filter === "mine" ? task.assignee === user.id : task.assignee === null)
    );
  });
  return (
    <article>
      <h2>Tareas y recordatorios</h2>
      <TaskForm products={products} members={members} run={run} />
      <label>
        Mostrar
        <select
          aria-label="Mostrar"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="open">Todas las pendientes</option>
          <option value="mine">Mis tareas</option>
          <option value="unassigned">Sin asignar</option>
          <option value="done">Hechas</option>
        </select>
      </label>
      {!filtered.length && <p>No hay tareas en esta vista.</p>}
      <ul>
        {filtered.map((t) => (
          <li key={t.id}>
            <div>
              <strong>{t.title}</strong>
              <small>
                {t.accepted_at && t.state === "open"
                  ? "Aceptada"
                  : states[t.state]}{" "}
                ·{" "}
                {members.find((m) => m.id === t.assignee)?.display_name ||
                  "Sin asignar"}
                {t.frozen_product &&
                  " · A la nevera: " +
                    t.portions +
                    " " +
                    (products.find((p) => p.id === t.frozen_product)?.name ||
                      "")}
                {t.remind_at &&
                  " · Aviso " + new Date(t.remind_at).toLocaleString("es-ES")}
              </small>
            </div>
            <div className="home-actions">
              <button
                onClick={() =>
                  run(() =>
                    edit("tasks", t.id, {
                      state: t.state === "done" ? "open" : "done",
                    }),
                  )
                }
              >
                {t.state === "done" ? "Reabrir" : "Hecha"}
              </button>
              <button
                onClick={() => setEditing(editing === t.id ? null : t.id)}
              >
                Editar tarea
              </button>
            </div>
            {editing === t.id && (
              <TaskForm
                task={t}
                members={members}
                run={run}
                onSaved={() => setEditing(null)}
              />
            )}
          </li>
        ))}
      </ul>
    </article>
  );
}
