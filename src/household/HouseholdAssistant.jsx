import { useState } from "react";
import { add, unlink } from "./service";

export default function HouseholdAssistant({ telegram, run }) {
  const [reply, setReply] = useState("");
  const [url, setUrl] = useState("");
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const message = new FormData(form).get("message");
    if (
      await run(
        async () => setReply((await add("command", { message })).reply),
        "",
      )
    )
      form.reset();
  }
  return (
    <>
      <article>
        <h2>Nilo en casa</h2>
        <p>
          Prueba «Mis tareas», «Lista», «Apunta leche, 2 pan y huevos», «Compré 4 leche»,
          «Tarea montar la cama» o «Ver serie Severance».
        </p>
        <p>
          Para un recordatorio escribe «Aviso DD/MM/AAAA HH:MM Descongelar la
          cena».
        </p>
        <form className="home-form" onSubmit={submit}>
          <label>
            Orden para Nilo
            <input name="message" maxLength="250" required />
          </label>
          <button>Enviar</button>
        </form>
        {reply && (
          <p className="home-reply" role="status">
            {reply}
          </p>
        )}
      </article>
      <article>
        <h2>Telegram</h2>
        {telegram.linked ? (
          <>
            <p>Tu cuenta está vinculada.</p>
            <button
              onClick={() =>
                run(async () => {
                  await unlink();
                  setUrl("");
                })
              }
            >
              Desvincular
            </button>
          </>
        ) : telegram.configured ? (
          <>
            <button
              onClick={() =>
                run(async () => setUrl((await add("telegram", {})).url), "")
              }
            >
              Preparar enlace personal
            </button>
            {url && (
              <a href={url} target="_blank" rel="noreferrer">
                Abrir el bot en Telegram · válido 10 minutos
              </a>
            )}
          </>
        ) : (
          <p>Telegram está pendiente de configurar en el servidor.</p>
        )}
      </article>
    </>
  );
}
