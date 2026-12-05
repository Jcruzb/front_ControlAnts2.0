/** Última copia de cada sección, para poder abrir la lista sin cobertura. */
const key = (scope, section) => "controlants.hogar.cache." + scope + "." + section;

export function writeCache(scope, section, data) {
  try {
    localStorage.setItem(
      key(scope, section),
      JSON.stringify({ savedAt: Date.now(), data }),
    );
  } catch {
    /* Sin espacio o en modo privado: la app sigue funcionando en línea. */
  }
}

export function readCache(scope, section) {
  try {
    return JSON.parse(localStorage.getItem(key(scope, section)));
  } catch {
    return null;
  }
}

/** Borra las copias locales (al cerrar sesión). */
export function clearCache() {
  try {
    Object.keys(localStorage)
      .filter((name) => name.startsWith("controlants.hogar.cache.") || name.startsWith("controlants.hogar.carro."))
      .forEach((name) => localStorage.removeItem(name));
  } catch {
    /* Nada que borrar. */
  }
}
