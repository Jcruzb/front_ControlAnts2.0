import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../services/api";
import { add, edit } from "./service";
import "./saved.css";

const groups = {
  party: "Cumple de Joy",
  joy: "Recetas de Joy",
  food: "Recetas de casa",
  book: "Libros",
};
const labels = {
  saved: "Guardado",
  favorite: "Favorita",
  chosen: "Elegida",
  reading: "Leyendo",
  read: "Leído",
  tried: "Probada",
};
const states = {
  party: ["saved", "favorite", "chosen"],
  book: ["saved", "reading", "read"],
  joy: ["saved", "favorite", "tried"],
  food: ["saved", "favorite", "tried"],
};
const allergy = {
  unknown: "Pendiente de revisar",
  contains: "Contiene",
  absent: "Sin este ingrediente (revisado)",
};
const art = { party: "✦", book: "Aa", joy: "✿", food: "❧" };
const blank = {
  title: "",
  collection: "party",
  url: "",
  notes: "",
  status: "saved",
  ingredients: "",
  author: "",
  egg: "unknown",
  kiwi: "unknown",
};
function source(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}
function media(url) {
  try {
    const u = new URL(url);
    if (
      ["www.instagram.com", "instagram.com"].includes(u.hostname) &&
      /^\/(reel|p|tv)\/[\w-]+\/?$/.test(u.pathname)
    )
      return (
        "https://www.instagram.com" + u.pathname.replace(/\/?$/, "/embed/")
      );
    const id =
      u.hostname === "youtu.be"
        ? u.pathname.slice(1)
        : ["www.youtube.com", "youtube.com"].includes(u.hostname)
          ? u.searchParams.get("v")
          : null;
    return id && /^[\w-]{11}$/.test(id)
      ? "https://www.youtube-nocookie.com/embed/" + id
      : null;
  } catch {
    return null;
  }
}
function Cover({ item }) {
  const video = media(item.url)?.match(
    /^https:\/\/www\.youtube-nocookie\.com\/embed\/([a-zA-Z0-9_-]+)$/,
  );
  return (
    <div className={"saved-cover " + item.collection}>
      {video && (
        <img
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          src={"https://i.ytimg.com/vi/" + video[1] + "/hqdefault.jpg"}
          onError={(e) => {
            e.currentTarget.hidden = true;
          }}
        />
      )}
      <span>{groups[item.collection]}</span>
      <b aria-hidden="true">{art[item.collection]}</b>
    </div>
  );
}
function Editor({ initial, run, finish, cancel }) {
  const [v, set] = useState({ ...blank, ...initial });
  const field = (key) => ({
    value: v[key],
    onChange: (e) => set({ ...v, [key]: e.target.value }),
  });
  const recipe = ["joy", "food"].includes(v.collection);
  async function submit(e) {
    e.preventDefault();
    const { collection, title, url, notes, status } = v;
    const body = {
      collection,
      title: title.trim(),
      url: url.trim(),
      notes,
      status,
      author: collection === "book" ? v.author : "",
      ingredients: recipe ? v.ingredients : "",
      egg: collection === "joy" ? v.egg : "unknown",
      kiwi: collection === "joy" ? v.kiwi : "unknown",
    };
    let row;
    const ok = await run(async () => {
      row = await (v.id ? edit("saved", v.id, body) : add("saved", body));
    }, "");
    if (ok) finish(row);
  }
  return (
    <form className="saved-editor" onSubmit={submit}>
      <h2>{v.id ? "Editar ficha" : "Guardar una idea"}</h2>
      <label>
        Colección
        <select
          value={v.collection}
          onChange={(e) =>
            set({ ...v, collection: e.target.value, status: "saved" })
          }
        >
          {Object.entries(groups).map(([k, n]) => (
            <option key={k} value={k}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <label>
        Título
        <input required maxLength={180} {...field("title")} />
      </label>
      <label>
        Enlace opcional
        <input
          type="url"
          maxLength={1500}
          placeholder="https://…"
          {...field("url")}
        />
      </label>
      {v.collection === "book" && (
        <label>
          Autor
          <input maxLength={120} {...field("author")} />
        </label>
      )}
      <label>
        Nota
        <textarea maxLength={3000} {...field("notes")} />
      </label>
      {recipe && (
        <label>
          Ingredientes anotados
          <textarea maxLength={2000} {...field("ingredients")} />
        </label>
      )}
      {v.collection === "joy" &&
        ["egg", "kiwi"].map((key) => (
          <label key={key}>
            {key === "egg" ? "Huevo" : "Kiwi"}
            <select {...field(key)}>
              {Object.entries(allergy).map(([k, n]) => (
                <option key={k} value={k}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        ))}
      <label>
        Estado
        <select {...field("status")}>
          {states[v.collection].map((k) => (
            <option key={k} value={k}>
              {labels[k]}
            </option>
          ))}
        </select>
      </label>
      <div className="buttons">
        <button className="btn">Guardar ficha</button>
        <button type="button" className="ghost" onClick={cancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
function Reader({ connected, run }) {
  const [code, setCode] = useState("");
  const url = window.location.origin + "/api/household/pulguita/";
  return (
    <details className="saved-reader">
      <summary>Conectar Pulguita {connected ? "· Vinculada" : ""}</summary>
      <p>
        Pide a Pulguita que abra este enlace en su navegador y pulse «Solicitar
        código».
      </p>
      <a href={url}>{url}</a>
      <p>
        Al vincularla podrá consultar vuestros guardados, inventario, lista de compra
        y tareas asignadas, y añadir fichas al hogar durante 30 días.
      </p>
      <form
        className="home-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await run(
              () => add("reader-devices", { code }),
              "Pulguita vinculada",
            )
          )
            setCode("");
        }}
      >
        <label>
          Código de Pulguita
          <input
            required
            value={code}
            maxLength={10}
            onChange={(e) => setCode(e.target.value)}
          />
        </label>
        <button className="btn">
          {connected ? "Reemplazar vinculación" : "Autorizar acceso"}
        </button>
      </form>
      {connected && (
        <button
          className="ghost"
          onClick={() =>
            run(
              () => api.delete("/household/reader-devices/"),
              "Acceso revocado",
            )
          }
        >
          Revocar acceso
        </button>
      )}
    </details>
  );
}
export default function Saved({ items, connected, run }) {
  const [params, setParams] = useSearchParams(),
    [group, setGroup] = useState(""),
    [query, setQuery] = useState(""),
    [editing, setEdit] = useState(null),
    [preview, setPreview] = useState(null),
    [filter, setFilter] = useState(""),
    [feedback, setFeedback] = useState("");
  const id = params.get("item"),
    selected = items.find((r) => String(r.id) === id);
  const open = (row) => {
    setEdit(null);
    setPreview(null);
    setParams(
      row ? { section: "guardados", item: row.id } : { section: "guardados" },
    );
  };
  const rows = items.filter(
    (r) =>
      (!group || r.collection === group) &&
      (!filter || (r.egg === "absent" && r.kiwi === "absent")) &&
      [r.title, r.notes, r.author, r.ingredients]
        .join(" ")
        .toLocaleLowerCase()
        .includes(query.trim().toLocaleLowerCase()),
  );
  if (editing || params.get("action") === "guardar")
    return (
      <Editor
        initial={editing || blank}
        run={run}
        cancel={() => open(selected)}
        finish={(r) => {
          setFeedback(
            r.created === false
              ? "Este enlace ya estaba guardado."
              : "Ficha guardada.",
          );
          open(r);
        }}
      />
    );
  if (id)
    return (
      <article>
        <button
          className="ghost"
          onClick={() => {
            open(null);
            setFeedback("");
          }}
        >
          ← Colecciones
        </button>
        {feedback && <p role="status">{feedback}</p>}
        {selected ? (
          <>
            <Cover item={selected} />
            <h2>{selected.title}</h2>
            <p>
              {[
                labels[selected.status],
                selected.author,
                selected.saved_by_name &&
                  "Guardado por " + selected.saved_by_name,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <p className="saved-note">{selected.notes}</p>
            {selected.ingredients && (
              <p className="saved-note">
                <strong>Ingredientes</strong>
                <br />
                {selected.ingredients}
              </p>
            )}
            {selected.collection === "joy" && (
              <p>
                Huevo · {allergy[selected.egg]}
                <br />
                Kiwi · {allergy[selected.kiwi]}
              </p>
            )}
            <div className="buttons">
              <button onClick={() => setEdit(selected)}>Editar ficha</button>
              {selected.url && (
                <a href={selected.url} target="_blank" rel="noreferrer">
                  Abrir en {source(selected.url)}
                </a>
              )}
              {media(selected.url) && (
                <button
                  onClick={() => setPreview(preview ? null : selected.id)}
                >
                  {preview ? "Cerrar vista previa" : "Ver publicación aquí"}
                </button>
              )}
            </div>
            {preview === selected.id && (
              <iframe
                className="saved-embed"
                title={selected.title}
                src={media(selected.url)}
                referrerPolicy="no-referrer"
                sandbox="allow-scripts allow-same-origin allow-popups"
                loading="lazy"
              />
            )}
          </>
        ) : (
          <p>Esta ficha ya no está disponible en vuestro hogar.</p>
        )}
      </article>
    );
  return (
    <>
      <div className="saved-toolbar">
        <input
          aria-label="Buscar en guardados"
          type="search"
          placeholder="Buscar por título, autor o ingrediente"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button
          className="btn"
          onClick={() => setEdit({ ...blank, collection: group || "party" })}
        >
          + Guardar idea
        </button>
      </div>
      <div className="filters">
        {Object.entries({ "": "Todas", ...groups }).map(([k, n]) => (
          <button
            key={k}
            className={"chip " + (k === group ? "on" : "")}
            aria-pressed={k === group}
            onClick={() => {
              setGroup(k);
              setFilter("");
            }}
          >
            {n}
          </button>
        ))}
      </div>
      {group === "joy" && (
        <label className="saved-filter">
          <input
            type="checkbox"
            checked={!!filter}
            onChange={(e) => setFilter(e.target.checked ? "checked" : "")}
          />
          Solo revisadas sin huevo ni kiwi
        </label>
      )}
      <div className="saved-grid">
        {rows.map((r) => (
          <button className="saved-card" key={r.id} onClick={() => open(r)}>
            <Cover item={r} />
            <div className="saved-caption">
              <small>
                {source(r.url) || r.author || groups[r.collection]} ·{" "}
                {labels[r.status]}
              </small>
              <h2>{r.title}</h2>
              {r.notes && <p>{r.notes}</p>}
            </div>
          </button>
        ))}
      </div>
      {!rows.length && (
        <p className="empty">
          {items.length
            ? "Sin fichas para esta búsqueda."
            : "Guardad el primer enlace, receta o libro del hogar."}
        </p>
      )}
      <Reader connected={connected} run={run} />
    </>
  );
}
