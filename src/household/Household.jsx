import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import api, {
  getApiErrorMessage,
  unwrapCollectionResponse,
} from "../services/api";
import { getFamilyMembers } from "../services/familyMembers";
import { getCategories } from "../services/categories";
import AppShell from "../app/AppShell";
import { list } from "./service";
import { readCache, writeCache } from "./offline";
import { useDueReminders } from "./reminders";
import Saved from "./Saved";
import Pantry from "./Pantry";
import ShoppingList from "./ShoppingList";
import Tasks from "./Tasks";
import Watchlist from "./Watchlist";
import HouseholdAssistant from "./HouseholdAssistant";
import HomeExpense from "./HomeExpense";
import HomeOverview, { MoneyOverview } from "./HomeOverview";

const sections = {
  inicio: "Inicio",
  compra: "Compra",
  inventario: "Inventario",
  tareas: "Tareas",
  guardados: "Guardados",
  ocio: "Ocio",
  nilo: "Nilo",
  dinero: "Dinero",
};
const titles = {
  Inicio: "Hoy",
  Compra: "Compra",
  Tareas: "Tareas",
  Inventario: "Inventario",
  Guardados: "Guardados",
  Ocio: "Qué ver",
  Nilo: "Nilo",
  Dinero: "Dinero",
};
const captions = {
  Compra: "Lista compartida",
  Tareas: "Tareas y avisos",
  Inventario: "Lo que hay en casa",
  Guardados: "Colecciones del hogar",
  Ocio: "Para otro momento",
  Nilo: "Asistente del hogar",
};
const REFRESH_MS = 30000;

export default function Household() {
  const { family, user } = useAuth();
  const scope = [family?.id, user?.id].join("-");
  return <Workspace key={scope} scope={scope} user={user} />;
}

async function load(section) {
  switch (section) {
    case "Inicio":
    case "Dinero": {
      // Periodo en curso: con el modo nómina no es el mes natural.
      const date = new Date();
      const current = await api
        .get("/period/")
        .then((data) => data?.current ?? null)
        .catch(() => null);
      const expenses = api
        .get("/expenses/", {
          params: {
            year: current?.year ?? date.getFullYear(),
            month: current?.month ?? date.getMonth() + 1,
          },
        })
        .then(unwrapCollectionResponse);
      if (section === "Dinero") {
        const [rows, categories, members, accounts] = await Promise.all([
          expenses,
          getCategories(),
          getFamilyMembers(),
          // Módulo opcional: si está apagado o falla, no se muestra nada.
          api.get("/accounts/").catch(() => null),
        ]);
        return { expenses: rows, categories, members, accounts: accounts?.enabled ? accounts.accounts : [] };
      }
      const [products, tasks, members, rows] = await Promise.all([
        list("products"),
        list("tasks"),
        getFamilyMembers(),
        expenses,
      ]);
      return { products, tasks, members, expenses: rows };
    }
    case "Compra": {
      const [products, members] = await Promise.all([
        list("products"),
        getFamilyMembers(),
      ]);
      return { products, members };
    }
    case "Tareas": {
      const [products, tasks, members] = await Promise.all([
        list("products"),
        list("tasks"),
        getFamilyMembers(),
      ]);
      return { products, tasks, members };
    }
    case "Guardados": {
      const [items, device] = await Promise.all([
        list("saved"),
        list("reader-devices"),
      ]);
      return { items, connected: device.connected };
    }
    case "Ocio":
      return { watchlist: await list("watchlist") };
    case "Nilo":
      return { telegram: await list("telegram") };
    default:
      return { products: await list("products") };
  }
}

function Workspace({ scope, user }) {
  const [params, setParams] = useSearchParams();
  const slug = sections[params.get("section")] ? params.get("section") : "inicio";
  const section = sections[slug];
  const open = (name) =>
    setParams({
      section: Object.keys(sections).find((key) => sections[key] === name),
    });
  const [data, setData] = useState(null);
  // Los mensajes pertenecen a la sección en la que nacieron.
  const [flash, setFlash] = useState({ section: null, error: "", notice: "" });
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const latest = useRef(0);
  const error = flash.section === section ? flash.error : "";
  const notice = flash.section === section ? flash.notice : "";
  const say = useCallback(
    (values) => setFlash({ section, error: "", notice: "", ...values }),
    [section],
  );

  const refresh = useCallback(async () => {
    const version = ++latest.current;
    try {
      const result = await load(section);
      if (version !== latest.current) return;
      writeCache(scope, section, result);
      setData({ section, ...result });
    } catch (err) {
      // Sin red: enseña la última copia guardada en este dispositivo.
      const cached = !err?.response && readCache(scope, section);
      if (!cached) throw err;
      if (version === latest.current)
        setData({ section, ...cached.data, offlineSince: cached.savedAt });
    }
  }, [section, scope]);

  useEffect(() => {
    let active = true;
    const sync = (quiet) =>
      refresh().catch((err) => {
        if (active && !quiet) say({ error: getApiErrorMessage(err) });
      });
    sync(false);
    const onFocus = () => sync(true);
    // Otros miembros cambian la lista: refresca solo cada medio minuto.
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && !pending.current) sync(true);
    }, REFRESH_MS);
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onFocus);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onFocus);
    };
  }, [refresh, say]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(
      () => setFlash((current) => ({ ...current, notice: "" })),
      3500,
    );
    return () => clearTimeout(timer);
  }, [notice]);

  useDueReminders(data?.section === section ? data.tasks : null);

  async function run(action, success = "Guardado") {
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    say({});
    let saved = false;
    try {
      const result = await action();
      saved = true;
      say({ notice: typeof result === "string" && result ? result : success });
      await refresh();
    } catch (err) {
      say({
        error: saved
          ? "Se guardó el cambio. Actualiza para ver los últimos datos."
          : err?.response
            ? getApiErrorMessage(err)
            : "Sin conexión. Inténtalo de nuevo cuando vuelva la red.",
      });
      if (err?.response?.status === 409) await refresh().catch(() => {});
    } finally {
      pending.current = false;
      setBusy(false);
    }
    return saved;
  }

  const ready = data?.section === section;
  return (
    <AppShell
      title={titles[section]}
      caption={
        captions[section] ||
        new Date().toLocaleDateString(
          "es-ES",
          section === "Inicio"
            ? { weekday: "long", day: "numeric", month: "long" }
            : { month: "long", year: "numeric" },
        )
      }
    >
      <div className={"home-content section-" + slug}>
        {error && (
          <div role="alert">
            {error}
            <button
              onClick={() =>
                refresh()
                  .then(() => say({}))
                  .catch((err) => say({ error: getApiErrorMessage(err) }))
              }
            >
              Actualizar
            </button>
          </div>
        )}
        {ready && data.offlineSince && (
          <p className="banner">
            Sin conexión · mostrando lo guardado a las{" "}
            {new Date(data.offlineSince).toLocaleTimeString("es-ES", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        )}
        {!ready && !error && (
          <div className="skeleton" aria-label="Cargando">
            <i />
            <i />
            <i />
          </div>
        )}
        {ready && (
          <fieldset disabled={busy} className="home-content">
            {section === "Inicio" && (
              <HomeOverview data={data} open={open} user={user} run={run} />
            )}
            {section === "Dinero" && params.get("action") === "gasto" && (
              <HomeExpense
                categories={data.categories}
                members={data.members}
                user={user}
                run={run}
                close={() => open("Dinero")}
              />
            )}
            {section === "Dinero" && (
              <MoneyOverview
                expenses={data.expenses}
                categories={data.categories}
               accounts={data.accounts} />
            )}
            {section === "Compra" && (
              <ShoppingList
                products={data.products}
                members={data.members}
                user={user}
                run={run}
                scope={scope}
              />
            )}
            {section === "Inventario" && (
              <Pantry products={data.products} run={run} />
            )}
            {section === "Tareas" && (
              <Tasks
                products={data.products}
                tasks={data.tasks}
                members={data.members}
                user={user}
                run={run}
              />
            )}
            {section === "Guardados" && (
              <Saved items={data.items} connected={data.connected} run={run} />
            )}
            {section === "Ocio" && (
              <Watchlist entries={data.watchlist} run={run} />
            )}
            {section === "Nilo" && (
              <HouseholdAssistant telegram={data.telegram} run={run} />
            )}
          </fieldset>
        )}
      </div>
      {notice && (
        <p className="toast" role="status">
          {notice}
        </p>
      )}
    </AppShell>
  );
}
