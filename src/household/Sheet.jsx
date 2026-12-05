import { useEffect, useRef } from "react";
import HomeIcon from "./HomeIcon";

/** Hoja modal: centrada en escritorio y desde abajo en móvil. */
export default function Sheet({ title, onClose, children }) {
  const dialog = useRef(null);
  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal?.();
    return () => node?.close?.();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="hui sheet"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="sheet-head">
        <h2>{title}</h2>
        <button type="button" className="icon-btn" aria-label="Cerrar" onClick={onClose}>
          <HomeIcon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
