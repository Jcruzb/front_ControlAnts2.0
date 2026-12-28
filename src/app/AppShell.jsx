import { useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useAppearance } from "../lib/appearance";
import HomeIcon from "../household/HomeIcon";
import { clearCache } from "../household/offline";
import ConfirmHost from "../components/ConfirmHost";
import { getPersonInitials, getPersonName } from "../utils/payers";
import FloatingCopilot from "../copilot/components/FloatingCopilot";
import "../household/home-theme.css";

const home = (section) => "/household?section=" + section;
const HOME_NAV = [
  ["Inicio", home("inicio")],
  ["Compra", home("compra")],
  ["Tareas", home("tareas")],
  ["Inventario", home("inventario")],
  ["Ocio", home("ocio")],
  ["Guardados", home("guardados")],
];
const MONEY_NAV = [
  ["Resumen", home("dinero")],
  ["Presupuesto", "/budget"],
  ["Gastos", "/expenses"],
  ["Ingresos", "/incomes"],
  ["Gastos fijos", "/recurring"],
];
// Páginas secundarias de Dinero. En escritorio van siempre a la vista, bajo las
// cinco secciones; en móvil salen del submenú de fichas (se llega por la hoja
// «Más» y por enlaces) y, estando en una, su ficha aparece la primera.
// Formato: [nombre, ruta, icono].
const MONEY_EXTRA = [
  ["Financiaciones", "/financing"],
  ["Categorías", "/categories"],
  ["Gráficos", "/dashboard", "Dashboard"],
];
const MORE_NAV = [
  ["Nilo", "/copilot"],
  ["Mi cuenta", "/account"],
];
// Hoja «Más» del móvil: lo que no cabe en las pestañas.
const SHEET_NAV = [...HOME_NAV.slice(3), ...MONEY_EXTRA, ...MORE_NAV];
const TABS = HOME_NAV.slice(0, 3);
const APPEARANCE = [
  ["system", "Sistema"],
  ["light", "Claro"],
  ["dark", "Oscuro"],
];

function Brand() {
  return (
    <div className="brand">
      <img src="/controlants-icon.svg" alt="" />
      ControlAnts
    </div>
  );
}

/**
 * Marco único de la app: barra lateral en escritorio y pestañas en móvil.
 * - Hogar pasa `title`, `caption` y `action`, y su contenido usa el sistema .hui.
 * - Las páginas de finanzas (Tailwind) se pintan con `finance` y siguen el mismo tono que el resto
 *   (en claro, por la capa `.tw-zone` de home-theme.css)
 *   hasta que se migren al tema claro.
 */
export default function AppShell({ title, caption, action, finance = false, children }) {
  const location = useLocation();
  const { user, logout } = useAuth();
  const { choice, select, tone } = useAppearance();
  const more = useRef(null);
  const here = location.pathname + location.search;
  const section = new URLSearchParams(location.search).get("section");
  const isOn = (url) =>
    url === here ||
    (url === home("inicio") && location.pathname === "/household" && !section) ||
    (!url.includes("?") && location.pathname === url) ||
    (url === "/expenses" && location.pathname.startsWith("/expenses"));
  const moneyExtra = MONEY_EXTRA.find(([, url]) => isOn(url));
  // Fichas del móvil: las cinco secciones y, delante, la página secundaria abierta.
  const moneyChips = moneyExtra ? [moneyExtra, ...MONEY_NAV] : MONEY_NAV;
  const inMoney = moneyChips.some(([, url]) => isOn(url));
  // En el Resumen ya hay un «+ Gasto» en la cifra principal: no se repite arriba.
  const onSummary = location.pathname === "/household" && section === "dinero";
  const canAddExpense = inMoney && !onSummary && location.pathname !== "/expenses/new";
  // El Dashboard ya muestra su propia acción de escritorio. Las demás vistas de
  // Dinero necesitan un acceso visible en la barra lateral (la cabecera solo existe en móvil).
  const addExpenseInRail = canAddExpense && location.pathname !== "/dashboard";
  const inMore = !inMoney && !TABS.some(([, url]) => isOn(url));
  // En la barra, el nombre de pila si lo hay (cabe siempre); si no, el nombre disponible.
  const userName = user?.first_name?.trim() || getPersonName(user) || "Mi cuenta";
  const initials = getPersonInitials(user) || "Yo";
  const signOut = () => {
    clearCache(); // las copias sin conexión no deben quedar en un dispositivo compartido
    return logout();
  };

  const item = ([name, url, icon]) => (
    <Link
      key={name}
      to={url}
      className={"nav-item" + (isOn(url) ? " on" : "")}
      aria-current={isOn(url) ? "page" : undefined}
      onClick={() => more.current?.close()}
    >
      <HomeIcon name={icon || name} />
      {name}
    </Link>
  );
  const appearance = (
    <div className="segmented" role="group" aria-label="Apariencia">
      {APPEARANCE.map(([value, label]) => (
        <button key={value} aria-pressed={choice === value} onClick={() => select(value)}>
          {label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="app-shell" data-tone={tone}>
      <aside className="hui rail">
        <Brand />
        <nav aria-label="Hogar">{HOME_NAV.map(item)}</nav>
        <div className="group-title">Dinero</div>
        {addExpenseInRail && (
          <Link className="btn" to="/expenses/new">
            + Añadir gasto
          </Link>
        )}
        <nav aria-label="Dinero">{MONEY_NAV.map(item)}</nav>
        <nav className="nav-minor" aria-label="Más de dinero">
          {MONEY_EXTRA.map(item)}
        </nav>
        <div className="group-title">Asistente</div>
        <nav aria-label="Asistente">{MORE_NAV.slice(0, 2).map(item)}</nav>
        <div className="rail-foot">
          {appearance}
          <div className="between">
            <Link className="who" to="/account">
              <span className="avatar">{initials}</span>
              <span className="who-name">
                {userName}
                <small>Mi cuenta</small>
              </span>
            </Link>
            <button className="icon-btn" aria-label="Cerrar sesión" onClick={signOut}>
              <HomeIcon name="Salir" />
            </button>
          </div>
        </div>
      </aside>

      <div className="app-main">
        <header className="hui topbar">
          <div className="topbar-row">
            <Brand />
            {canAddExpense && (
              <Link className="link" to="/expenses/new">
                + Gasto
              </Link>
            )}
          </div>
          {inMoney && (
            <nav className="subnav" aria-label="Secciones de dinero">
              {moneyChips.map(([name, url]) => (
                <Link
                  key={name}
                  to={url}
                  className={"chip" + (isOn(url) ? " on" : "")}
                  aria-current={isOn(url) ? "page" : undefined}
                >
                  {name}
                </Link>
              ))}
            </nav>
          )}
        </header>
        {finance ? (
          <main className="tw-zone">
            {children}
            <div className="copilot-fab">
              <FloatingCopilot />
            </div>
          </main>
        ) : (
          <main className="hui page">
            {title && (
              <div className="heading">
                <div>
                  {caption && <div className="k">{caption}</div>}
                  <h1>{title}</h1>
                </div>
                {action}
              </div>
            )}
            {children}
          </main>
        )}
      </div>

      <nav className="hui tabbar" aria-label="Navegación principal">
        {TABS.map(([name, url]) => (
          <Link
            key={name}
            to={url}
            className={"tab" + (isOn(url) ? " on" : "")}
            aria-current={isOn(url) ? "page" : undefined}
          >
            <HomeIcon name={name} />
            {name}
          </Link>
        ))}
        <Link
          to={home("dinero")}
          className={"tab" + (inMoney ? " on" : "")}
          aria-current={isOn(home("dinero")) ? "page" : undefined}
        >
          <HomeIcon name="Dinero" />
          Dinero
        </Link>
        <button className={"tab" + (inMore ? " on" : "")} onClick={() => more.current.showModal()}>
          <HomeIcon name="Más" />
          Más
        </button>
      </nav>

      <dialog ref={more} className="hui sheet" aria-label="Más secciones">
        <div className="sheet-head">
          <h2>Más</h2>
          <button className="icon-btn" aria-label="Cerrar" onClick={() => more.current.close()}>
            <HomeIcon name="close" />
          </button>
        </div>
        <div className="menu">
          {SHEET_NAV.map(item)}
          <button
            className="nav-item"
            onClick={() => {
              more.current.close();
              signOut();
            }}
          >
            <HomeIcon name="Salir" />
            Cerrar sesión
          </button>
        </div>
        <div className="group-title">Apariencia</div>
        {appearance}
      </dialog>
      <ConfirmHost />
    </div>
  );
}
