import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { getApiErrorMessage } from "../services/api";
import { getFamilyMembers } from "../services/familyMembers";
import { list } from "./service";
import Pantry from "./Pantry";
import Tasks from "./Tasks";
import Watchlist from "./Watchlist";
import HouseholdAssistant from "./HouseholdAssistant";
import Checkout from "./Checkout";
import "./household.css";

const sections = ["Compra", "Inventario", "Tareas", "Ocio", "Nilo y Telegram"];

export default function Household() {
  const { family, user } = useAuth();
  const scope = [family?.id, user?.id].join("-");
  return <Workspace key={scope} scope={scope} user={user} />;
}

function Workspace({ scope, user }) {
  const [section, setSection] = useState(() =>
    new URLSearchParams(window.location.search).get("section") === "nilo"
      ? "Nilo y Telegram"
      : "Compra",
  );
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
      case "Tareas": {
        const [products, tasks, members] = await Promise.all([
          list("products"),
          list("tasks"),
          getFamilyMembers(),
        ]);
        result = { products, tasks, members };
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
    <section className="household">
      <h1>Hogar</h1>
      <nav aria-label="Secciones del hogar">
        {sections.map((s) => (
          <button
            key={s}
            disabled={busy}
            aria-pressed={section === s}
            onClick={() => {
              setSection(s);
              setError("");
              setNotice("");
            }}
          >
            {s}
          </button>
        ))}
      </nav>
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
        <fieldset disabled={busy} className="home-content">
          {section === "Compra" && (
            <>
              <Pantry key="buy" shopping products={data.products} run={run} />
              <Checkout products={data.products} run={run} scope={scope} />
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
          {section === "Ocio" && (
            <Watchlist entries={data.watchlist} run={run} />
          )}
          {section === "Nilo y Telegram" && (
            <HouseholdAssistant telegram={data.telegram} run={run} />
          )}
        </fieldset>
      )}
    </section>
  );
}
