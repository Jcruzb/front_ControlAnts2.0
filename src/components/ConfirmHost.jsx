import { useEffect, useRef, useState } from "react";
import { registerConfirmHost } from "./confirmDialog";

export default function ConfirmHost() {
  const [request, setRequest] = useState(null);
  const dialog = useRef(null);
  useEffect(() => registerConfirmHost(setRequest), []);
  useEffect(() => {
    if (request && !dialog.current?.open) dialog.current?.showModal();
  }, [request]);
  function answer(value) {
    dialog.current?.close();
    request?.resolve(value);
    setRequest(null);
  }
  return (
    <dialog
      ref={dialog}
      className="hui sheet"
      aria-label="Confirmación"
      onCancel={(event) => {
        event.preventDefault();
        answer(false);
      }}
    >
      {request && (
        <>
          <h2>{request.title || "¿Seguro?"}</h2>
          <p className="spaced">{request.message}</p>
          <div className="sheet-foot">
            <button className="ghost" onClick={() => answer(false)}>
              Cancelar
            </button>
            <button
              className={request.danger ? "btn danger" : "btn"}
              onClick={() => answer(true)}
            >
              {request.confirmLabel || (request.danger ? "Eliminar" : "Aceptar")}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
