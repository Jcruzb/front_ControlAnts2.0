const clean = (value) => (typeof value === "string" ? value.trim() : "");

/**
 * Nombre de una persona (miembro, pagador o usuario de la sesión).
 * Orden: `display_name`, nombre completo, nombre de pila y, solo al final,
 * el nombre de usuario o el correo. Devuelve "" si no hay nada.
 *
 * El backend rellena `display_name` con el usuario cuando la persona aún no ha
 * escrito su nombre: en ese caso se prefiere cualquier nombre real disponible.
 */
export function getPersonName(person) {
  if (!person || typeof person !== "object") return "";
  const username = clean(person.username);
  const fullName = [clean(person.first_name), clean(person.last_name)]
    .filter(Boolean)
    .join(" ");
  const displayName = clean(person.display_name);
  const realName = clean(person.name) || clean(person.full_name) || fullName;

  if (displayName && displayName !== username) return displayName;
  return realName || displayName || username || clean(person.email);
}

/** Iniciales para el avatar: «Juan Cruz» → «JC», «jcruz» → «JC». */
export function getPersonInitials(person) {
  const name = getPersonName(person);
  const words = name.split(/\s+/).filter(Boolean);
  const letters =
    words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2);
  return letters.toUpperCase();
}

export function getPayerDisplayName(payer) {
  const rawId = payer?.id ?? payer?.pk ?? "";
  const fallback = rawId ? `Pagador #${rawId}` : "Sin nombre";

  return getPersonName(payer) || fallback;
}

export function getPayerSecondaryText(payer) {
  const displayName = getPayerDisplayName(payer);

  if (payer?.email && payer.email !== displayName) {
    return payer.email;
  }

  return "";
}
