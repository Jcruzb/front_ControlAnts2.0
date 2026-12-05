/**
 * Sustituto de window.confirm con el diseño de la app.
 * Uso: if (!(await confirmDialog("¿Eliminar?", { danger: true }))) return;
 * <ConfirmHost /> (en AppShell) muestra el diálogo. Si no está montado,
 * se recurre a window.confirm para no bloquear la acción.
 */
let host = null;

export function registerConfirmHost(handler) {
  host = handler;
  return () => {
    if (host === handler) host = null;
  };
}

export function confirmDialog(message, options = {}) {
  if (!host) return Promise.resolve(window.confirm(message));
  return new Promise((resolve) => host({ message, ...options, resolve }));
}
