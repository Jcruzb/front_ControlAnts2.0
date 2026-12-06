import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import api, {
  getApiErrorMessage,
  unwrapCollectionResponse,
} from "../services/api";
import { getFamilyMembers } from "../services/familyMembers";
import { getCategories } from "../services/categories";
import { calendarWindow } from "../utils/period";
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

async function load(section, known = null) {
  switch (section) {
    case "Inicio":
    case "Dinero": {
      // Periodo en curso: con el modo nómina no es el mes natural.
      const date = new Date();
      const current = await api
        .get("/period/")
        .then((data) => data?.current ?? null)
        .catch(() => null);
      const period = {
        year: current?.year ?? date.getFullYear(),
        month: current?.month ?? date.getMonth() + 1,
      };
      const expenses = api
        .get("/expenses/", { params: period })
        .then(unwrapCollectionResponse);
      // Misma fuente que Presupuesto para «Lleváis gastado X € de Y €».
      // Si falla, Resumen e Inicio enseñan solo lo gastado.
      // `failed` distingue «no ha respondido» de «no hay presupuesto».
      // `known` es el presupuesto ya cargado: el refresco de cada 30 s lo reutiliza.
      // Solo vale si es del mismo periodo (al cobrar la nómina cambia).
      const budgetKey = `${period.year}-${period.month}`;
      const budgetRequest = known?.key === budgetKey
        ? Promise.resolve(known)
        : api
            .get("/budget/", { params: period })
            .then((data) => ({
              value: data && typeof data === "object" && !Array.isArray(data) ? data : null,
              failed: false,
            }))
            .catch(() => ({ value: null, failed: true }));
      if (section === "Dinero") {
        const [rows, categories, members, accounts, budget] = await Promise.all([
          expenses,
          getCategories(),
          getFamilyMembers(),
          // Módulo opcional: si está apagado o falla, no se muestra nada.
          api.get("/accounts/").catch(() => null),
          budgetRequest,
        ]);
        return {
          expenses: rows,
          categories,
          members,
          accounts: accounts?.enabled ? accounts.accounts : [],
          budget: budget.value,
          budgetFailed: budget.failed,
          budgetKey,
        };
      }
      const [products, tasks, members, rows, budget] = await Promise.all([
        list("products"),
        list("tasks"),
        getFamilyMembers(),
        expenses,
        budgetRequest,
      ]);
      return {
        products,
        tasks,
        members,
        expenses: rows,
        budget: budget.value,
        budgetFailed: budget.failed,
        budgetKey,
        // Fechas reales del periodo (nómina o mes natural) para los días que quedan.
        period:
          current?.starts_on && current?.ends_on
            ? current
            : calendarWindow(period.year, period.month),
      };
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

  // Presupuesto cargado por última vez en esta sección y periodo (si respondió).
  const budgetSeen = useRef(null);
  // Refrescos completos en curso: mientras haya uno, el de fondo no se lanza.
  const loading = useRef(0);
  // `quick`: refresco de fondo; no vuelve a pedir /budget/ (solo cambia al
  // apuntar gastos, y eso pasa por `run`, por el foco o por entrar en la sección).
  const refresh = useCallback(async (quick = false) => {
    const version = ++latest.current;
    if (!quick) loading.current += 1;
    try {
      const seen = budgetSeen.current;
      const result = await load(section, quick && seen?.section === section ? seen.budget : null);
      if (version !== latest.current) return;
      // `load` descarta el guardado si el periodo ya es otro.
      budgetSeen.current =
        "budget" in result && !result.budgetFailed
          ? { section, budget: { key: result.budgetKey, value: result.budget, failed: false } }
          : null;
      writeCache(scope, section, result);
      setData({ section, ...result });
    } catch (err) {
      // Sin red: enseña la última copia guardada en este dispositivo.
      const cached = !err?.response && readCache(scope, section);
      if (!cached) throw err;
      if (version === latest.current)
        setData({ section, ...cached.data, offlineSince: cached.savedAt });
    } finally {
      if (!quick) loading.current -= 1;
    }
  }, [section, scope]);

  useEffect(() => {
    let active = true;
    const sync = (quiet, quick = false) =>
      refresh(quick).catch((err) => {
        if (active && !quiet) say({ error: getApiErrorMessage(err) });
      });
    sync(false);
    const onFocus = () => sync(true);
    // Otros miembros cambian la lista: refresca solo cada medio minuto.
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && !pending.current && loading.current === 0)
        sync(true, true);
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
          ? "Se guardó el cambio. Actualizad para ver los últimos datos."
          : err?.response
            ? getApiErrorMessage(err)
            : "Sin conexión. Intentadlo de nuevo cuando vuelva la red.",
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
                accounts={data.accounts}
                budget={data.budget}
              />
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
