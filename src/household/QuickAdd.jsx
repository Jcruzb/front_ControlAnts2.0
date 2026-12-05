import { useEffect, useRef, useState } from "react";
import HomeIcon from "./HomeIcon";

/**
 * Campo único para añadir escribiendo o dictando.
 * `onSubmit(text)` devuelve true si se guardó; entonces el campo se vacía.
 */
export default function QuickAdd({ label, placeholder, button = "Añadir", onSubmit, maxLength = 400 }) {
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const recorder = useRef(null);
  const Recognition =
    typeof window !== "undefined" &&
    (window.SpeechRecognition || window.webkitSpeechRecognition);
  useEffect(() => () => recorder.current?.abort(), []);

  async function submit(event) {
    event.preventDefault();
    const value = text.trim();
    if (value && (await onSubmit(value))) setText("");
  }
  function dictate() {
    if (listening) {
      recorder.current?.stop();
      return;
    }
    const session = new Recognition();
    session.lang = "es-ES";
    session.interimResults = false;
    session.onresult = (event) => {
      const heard = Array.from(event.results, (result) => result[0].transcript).join(" ");
      setText((current) => (current ? current + " " : "") + heard.trim());
    };
    session.onend = () => setListening(false);
    session.onerror = () => setListening(false);
    recorder.current = session;
    setListening(true);
    session.start();
  }
  return (
    <form className="quick" onSubmit={submit}>
      <HomeIcon name="plus" className="icon lead" />
      <input
        aria-label={label}
        placeholder={placeholder}
        value={text}
        maxLength={maxLength}
        enterKeyHint="send"
        autoComplete="off"
        onChange={(event) => setText(event.target.value)}
      />
      {Recognition && (
        <button
          type="button"
          className={"icon-btn" + (listening ? " live" : "")}
          aria-label={listening ? "Detener dictado" : "Dictar"}
          aria-pressed={listening}
          onClick={dictate}
        >
          <HomeIcon name="mic" />
        </button>
      )}
      <button disabled={!text.trim()}>{button}</button>
    </form>
  );
}
