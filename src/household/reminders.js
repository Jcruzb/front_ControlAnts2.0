import { useEffect } from "react";

const HORIZON_MS = 6 * 60 * 60 * 1000;
const shown = new Set();

export const notificationsSupported = () => typeof Notification !== "undefined";

/**
 * Avisos en este dispositivo mientras la app está abierta o instalada en
 * segundo plano. Con la app cerrada, los avisos siguen llegando por Telegram.
 */
export function useDueReminders(tasks) {
  useEffect(() => {
    if (!tasks || !notificationsSupported() || Notification.permission !== "granted")
      return undefined;
    const timers = tasks
      .filter((task) => task.state !== "done" && task.remind_at)
      .map((task) => {
        const wait = new Date(task.remind_at).getTime() - Date.now();
        const id = task.id + "@" + task.remind_at;
        if (wait < -60000 || wait > HORIZON_MS || shown.has(id)) return null;
        return setTimeout(async () => {
          shown.add(id);
          const options = { body: "Aviso de ControlAnts", tag: "tarea-" + task.id, icon: "/icon-192.png" };
          try {
            const worker = await navigator.serviceWorker?.getRegistration();
            if (worker) await worker.showNotification(task.title, options);
            else new Notification(task.title, options);
          } catch {
            /* El navegador no permite notificar ahora. */
          }
        }, Math.max(0, wait));
      });
    return () => timers.forEach((timer) => timer && clearTimeout(timer));
  }, [tasks]);
}
