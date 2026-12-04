import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import api, {
  getApiErrorMessage,
  unwrapCollectionResponse,
} from "../services/api";
import { getFamilyMembers } from "../services/familyMembers";
import { list } from "./service";
import Saved from "./Saved";
import Pantry from "./Pantry";
import Tasks from "./Tasks";
import Watchlist from "./Watchlist";
import HouseholdAssistant from "./HouseholdAssistant";
import Checkout from "./Checkout";
import { getCategories } from "../services/categories";
import HomeExpense from "./HomeExpense";
import HomeShell from "./HomeShell";
import HomeOverview, { MoneyOverview } from "./HomeOverview";
import { useSearchParams } from "react-router-dom";

const sections = {
  inicio: "Inicio",
  compra: "Compra",
  inventario: "Inventario",
  tareas: "Tareas",
  guardados: "Guardados",
  ocio: "Ocio",
  nilo: "Nilo y Telegram",
  dinero: "Dinero",
};

export default function Household() {
  const { family, user } = useAuth();
  const scope = [family?.id, user?.id].join("-");
  return <Workspace key={scope} scope={scope} user={user} />;
}

function Workspace({ scope, user }) {
  const [params, setParams] = useSearchParams();
  const section = sections[params.get("section")] || "Inicio";
  function open(name) {
    setError("");
    setNotice("");
    setParams({
      section: Object.keys(sections).find((key) => sections[key] === name),
    });
  }
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const pending = useRef(false);
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const version = ++latest.current;
    let result;
    switch (section) {
      case "Inicio":
      case "Dinero": {
        const date = new Date();
        const expenses = api
          .get("/expenses/", {
            params: { year: date.getFullYear(), month: date.getMonth() + 1 },
          })
          .then(unwrapCollectionResponse);
        if (section === "Dinero") {
          const [rows, categories, members] = await Promise.all([
            expenses,
            getCategories(),
            getFamilyMembers(),
          ]);
          result = { expenses: rows, categories, members };
          break;
        }
        const [products, tasks, members, rows] = await Promise.all([
          list("products"),
          list("tasks"),
          getFamilyMembers(),
          expenses,
        ]);
        result = { products, tasks, members, expenses: rows };
        break;
      }
      case "Compra":
        result = {
          products: await list("products"),
          members: await getFamilyMembers(),
        };
        break;
      case "Tareas": {
        const [products, tasks, members] = await Promise.all([
          list("products"),
          list("tasks"),
          getFamilyMembers(),
        ]);
        result = { products, tasks, members };
        break;
      }
      case "Guardados": {
        const [items, device] = await Promise.all([
          list("saved"),
          list("reader-devices"),
        ]);
        result = { items, connected: device.connected };
        break;
      }
      case "Ocio":
        result = { watchlist: await list("watchlist") };
        break;
      case "Nilo y Telegram":
        result = { telegram: await list("telegram") };
        break;
      default:
        result = { products: await list("products") };
    }
    if (version === latest.current) setData({ section, ...result });
  }, [section]);

  useEffect(() => {
    let active = true;
    const sync = () =>
      refresh().catch((err) => {
        if (active) setError(getApiErrorMessage(err));
      });
    sync();
    window.addEventListener("focus", sync);
    return () => {
      active = false;
      window.removeEventListener("focus", sync);
    };
  }, [refresh]);

  async function run(action, success = "Guardado") {
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    let saved = false;
    try {
      await action();
      saved = true;
      setNotice(success);
      await refresh();
    } catch (err) {
      setError(
        saved
          ? "Se guardó el cambio. Actualiza para ver los últimos datos."
          : getApiErrorMessage(err),
      );
      if (err?.response?.status === 409) await refresh().catch(() => {});
    } finally {
      pending.current = false;
      setBusy(false);
    }
    return saved;
  }

  return (
    <HomeShell section={section} open={open} user={user} busy={busy}>
      {error && (
        <div role="alert">
          {error}{" "}
          <button
            onClick={() =>
              refresh()
                .then(() => setError(""))
                .catch((err) => setError(getApiErrorMessage(err)))
            }
          >
            Actualizar
          </button>
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
      {data?.section !== section && !error && <p>Cargando hogar…</p>}
      {data?.section === section && (
        <fieldset
          disabled={busy}
          className={
            "home-content section-" + (params.get("section") || "inicio")
          }
        >
          {section === "Inicio" && <HomeOverview data={data} open={open} />}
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
            />
          )}
          {section === "Compra" && (
            <>
              <Pantry key="buy" shopping products={data.products} run={run} />
              <Checkout
                products={data.products}
                members={data.members}
                user={user}
                run={run}
                scope={scope}
              />
            </>
          )}
          {section === "Inventario" && (
            <Pantry key="stock" products={data.products} run={run} />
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
          {section === "Nilo y Telegram" && (
            <HouseholdAssistant telegram={data.telegram} run={run} />
          )}
        </fieldset>
      )}
    </HomeShell>
  );
}
