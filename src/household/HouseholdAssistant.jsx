import { useState } from "react";
import { Link } from "react-router-dom";
import { add, unlink } from "./service";
import QuickAdd from "./QuickAdd";
import { notificationsSupported } from "./reminders";

const examples = [
  "Lista",
  "Mis tareas",
  "Apunta leche, 2 pan y huevos",
  "Compré leche y pan",
  "Recuérdame mañana a las 9 sacar la basura",
  "Recuérdame cada martes tirar el vidrio",
  "Quita leche de la lista",
  "Ver serie Severance",
];

export default function HouseholdAssistant({ telegram, run }) {
  const [talk, setTalk] = useState([]);
  const [url, setUrl] = useState("");
  const [permission, setPermission] = useState(() =>
    notificationsSupported() ? Notification.permission : "unsupported",
  );
  const send = (message) =>
    run(async () => {
      const { reply } = await add("command", { message });
      setTalk((rows) => [{ message, reply }, ...rows].slice(0, 6));
    }, "");
  return (
    <>
      <QuickAdd
        label="Mensaje para Nilo"
        placeholder="Pídele algo a Nilo"
        button="Enviar"
        maxLength={500}
        onSubmit={send}
      />
      <div className="filters">
        {examples.map((text) => (
          <button key={text} type="button" className="chip" onClick={() => send(text)}>
            {text}
          </button>
        ))}
      </div>
      {talk.map((row, index) => (
        <article key={talk.length - index}>
          <small>{row.message}</small>
          <p className="home-reply" role={index === 0 ? "status" : undefined}>
            {row.reply}
          </p>
        </article>
      ))}
      <article>
        <h2>Telegram</h2>
        <p>
          El mismo Nilo, desde el móvil: escribe o manda una nota de voz al bot.
          Los avisos de las tareas llegan por ahí aunque la app esté cerrada.
        </p>
        <div className="home-actions spaced">
          {telegram.linked ? (
            <>
              <span className="pill ok">Cuenta vinculada</span>
              <button
                className="ghost"
                onClick={() =>
                  run(async () => {
                    await unlink();
                    setUrl("");
                  }, "Telegram desvinculado")
                }
              >
                Desvincular
              </button>
            </>
          ) : telegram.configured ? (
            <>
              <button className="btn" onClick={() => run(async () => setUrl((await add("telegram", {})).url), "")}>
                Preparar enlace personal
              </button>
              {url && (
                <a className="ghost" href={url} target="_blank" rel="noreferrer">
                  Abrir el bot · válido 10 minutos
                </a>
              )}
            </>
          ) : (
            <span className="pill warn">Pendiente de configurar en el servidor</span>
          )}
        </div>
      </article>
      <article>
        <h2>Avisos en este dispositivo</h2>
        <p>
          Muestra una notificación a la hora del aviso mientras ControlAnts esté
          abierta o instalada en segundo plano.
        </p>
        <div className="home-actions spaced">
          {permission === "granted" && <span className="pill ok">Activados</span>}
          {permission === "denied" && (
            <span className="pill warn">Bloqueados en los ajustes del navegador</span>
          )}
          {permission === "unsupported" && (
            <span className="pill">Este navegador no admite notificaciones</span>
          )}
          {permission === "default" && (
            <button className="btn" onClick={async () => setPermission(await Notification.requestPermission())}>
              Activar avisos
            </button>
          )}
        </div>
      </article>
      <article>
        <h2>Copiloto financiero</h2>
        <p>Para preguntas sobre presupuesto, gastos e ingresos.</p>
        <div className="home-actions spaced">
          <Link className="ghost" to="/copilot">
            Abrir Copiloto
          </Link>
        </div>
      </article>
    </>
  );
}
