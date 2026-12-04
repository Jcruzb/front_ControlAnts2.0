import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import HomeIcon from "./HomeIcon";
import "./home-theme.css";

const sections = [
  "Inicio",
  "Compra",
  "Tareas",
  "Inventario",
  "Dinero",
  "Ocio",
  "Guardados",
  "Nilo y Telegram",
];
const titles = { Inicio: "Hoy en casa", Tareas: "Tareas y avisos" };
const captions = {
  Compra: "Lista compartida",
  Tareas: "Reparto del hogar",
  Guardados: "Colecciones del hogar",
  Inventario: "Existencias del hogar",
  Ocio: "Para otro momento",
  "Nilo y Telegram": "Asistente del hogar",
};
const key = "controlants.hogar.apariencia";
function useAppearance() {
  const [choice, choose] = useState(() => {
    try {
      return localStorage.getItem(key) || "system";
    } catch {
      return "system";
    }
  });
  const [dark, setDark] = useState(
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
  );
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setDark(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  function select(value) {
    choose(value);
    try {
      localStorage.setItem(key, value);
    } catch {
      /* Session preference still applies. */
    }
  }
  return {
    choice,
    select,
    tone: choice === "system" ? (dark ? "dark" : "light") : choice,
  };
}
function Brand() {
  return (
    <div className="brand">
      <i>
        <HomeIcon name="brand" />
      </i>
      ControlAnts
    </div>
  );
}
export default function HomeShell({ section, open, user, busy, children }) {
  const { choice, select, tone } = useAppearance(),
    more = useRef(null),
    add = useRef(null);
  const today = new Date();
  function route(name) {
    more.current?.close();
    add.current?.close();
    open(name);
    window.scrollTo(0, 0);
  }
  function nav(name) {
    return (
      <button
        key={name}
        disabled={busy}
        className={section === name ? "on" : ""}
        aria-current={section === name ? "page" : undefined}
        onClick={() => route(name)}
      >
        <HomeIcon name={name} />
        {name}
      </button>
    );
  }
  const userName = user?.first_name || user?.username || "Mi cuenta";
  return (
    <section className="household" data-tone={tone}>
      <div className="shell">
        <aside className="rail">
          <Brand />
          <nav aria-label="Secciones del hogar">
            {sections.map(nav)}
            <Link to="/copilot">Copiloto</Link>
          </nav>
          <footer>
            <span className="person">{userName.slice(0, 2).toUpperCase()}</span>
            <Link className="user-name" to="/account">
              {userName}
              <small>Mi cuenta</small>
            </Link>
          </footer>
        </aside>
        <main className="main">
          <header className="top">
            <Brand />
            <span className="crumb">
              ControlAnts / <strong>{section}</strong>
            </span>
            <label className="meta">
              <span className="crumb">Apariencia</span>
              <select
                aria-label="Apariencia"
                value={choice}
                onChange={(e) => select(e.target.value)}
              >
                <option value="system">Sistema</option>
                <option value="light">Claro</option>
                <option value="dark">Oscuro</option>
              </select>
            </label>
          </header>
          <div className="heading">
            <div>
              <div className="k">
                {captions[section] ||
                  today.toLocaleDateString(
                    "es-ES",
                    section === "Inicio"
                      ? { weekday: "long", day: "numeric", month: "long" }
                      : { month: "long", year: "numeric" },
                  )}
              </div>
              <h1>{titles[section] || section}</h1>
            </div>
            {section === "Inicio" && (
              <button className="ghost" onClick={() => add.current.showModal()}>
                + Añadir
              </button>
            )}
          </div>
          {children}
        </main>
      </div>
      <nav className="mobile" aria-label="Navegación móvil">
        {["Inicio", "Compra", "Tareas", "Dinero"].map(nav)}
        <button
          className={
            ["Inventario", "Ocio", "Guardados", "Nilo y Telegram"].includes(
              section,
            )
              ? "on"
              : ""
          }
          onClick={() => more.current.showModal()}
        >
          <HomeIcon name="Más" />
          Más
        </button>
      </nav>
      <dialog ref={more} aria-label="Más secciones">
        <h2>Más secciones</h2>
        <div className="filters spaced">
          {sections.slice(3).map(nav)}
          <Link className="ghost" to="/account">
            Mi cuenta
          </Link>
          <Link className="ghost" to="/copilot">
            Copiloto
          </Link>
        </div>
        <button className="ghost" onClick={() => more.current.close()}>
          Cerrar
        </button>
      </dialog>
      <dialog ref={add} aria-label="Añadir al hogar">
        <h2>Añadir al hogar</h2>
        <div className="filters spaced">
          {[
            ["Compra", "Producto a la lista"],
            ["Tareas", "Tarea o aviso"],
            ["Ocio", "Recomendación"],
          ].map(([s, label]) => (
            <button key={s} className="ghost" onClick={() => route(s)}>
              {label}
            </button>
          ))}
          <Link
            className="ghost"
            to="/household?section=guardados&action=guardar"
            onClick={() => add.current.close()}
          >
            Guardar enlace o libro
          </Link>
          <Link
            className="ghost"
            to="/household?section=dinero&action=gasto"
            onClick={() => add.current.close()}
          >
            Gasto
          </Link>
        </div>
        <button className="ghost" onClick={() => add.current.close()}>
          Cerrar
        </button>
      </dialog>
    </section>
  );
}
