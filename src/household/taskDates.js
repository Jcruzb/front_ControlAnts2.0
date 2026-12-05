const startOfDay = (date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** Agrupa como una agenda: atrasadas, hoy, mañana, más adelante y sin fecha. */
export function agendaGroup(task, now = new Date()) {
  if (!task.remind_at) return "Sin fecha";
  const when = new Date(task.remind_at);
  const days = Math.round((startOfDay(when) - startOfDay(now)) / 86400000);
  if (when < now && days <= 0) return days < 0 ? "Atrasadas" : "Hoy";
  if (days === 0) return "Hoy";
  if (days === 1) return "Mañana";
  if (days <= 7) return "Esta semana";
  return "Más adelante";
}
export const agendaOrder = ["Atrasadas", "Hoy", "Mañana", "Esta semana", "Más adelante", "Sin fecha"];

export function whenLabel(value) {
  const when = new Date(value);
  return when.toLocaleString("es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

