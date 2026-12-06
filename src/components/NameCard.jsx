import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { getAuthErrorMessage, updateMe } from "../services/authApi";
import { getPersonName } from "../utils/payers";

const FIELD =
  "mt-2 block min-h-11 w-full rounded-2xl border border-[var(--line)] bg-[var(--surface-2)] px-4 py-3 text-base text-[var(--ink)] transition placeholder:text-[var(--faint)] focus:border-[var(--accent)] focus:outline-2 focus:outline-offset-2 focus:outline-[var(--accent)]";

function firstError(error, field) {
  const value = error?.response?.data?.[field];
  return Array.isArray(value) ? String(value[0] ?? "") : typeof value === "string" ? value : "";
}

/**
 * «Tu nombre»: el nombre con el que la persona aparece en la app (quién ha
 * pagado, tareas…). Contrato: PATCH /api/auth/me/ con { first_name, last_name }.
 */
export default function NameCard() {
  const { user, syncSession, updateUser } = useAuth();
  const [form, setForm] = useState({ first_name: "", last_name: "" });
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  // Rellena con lo que ya hay en la sesión, sin pisar lo que se está escribiendo.
  useEffect(() => {
    if (touched) return;
    setForm({ first_name: user?.first_name || "", last_name: user?.last_name || "" });
  }, [touched, user?.first_name, user?.last_name]);

  const change = (field) => (event) => {
    const value = event.target.value;
    setTouched(true);
    setError("");
    setSaved("");
    setForm((current) => ({ ...current, [field]: value }));
  };

  async function save(event) {
    event.preventDefault();
    if (saving) return;
    const payload = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
    };
    if (!payload.first_name) {
      setError("Escribe tu nombre.");
      return;
    }
    try {
      setSaving(true);
      setError("");
      setSaved("");
      const data = await updateMe(payload);
      // Respuesta: { authenticated, user: { first_name, last_name, display_name… }, profile, family }.
      // Si no llegara la sesión completa, se actualiza solo el usuario (nunca se cierra la sesión).
      const next = data?.user ?? {};
      if (data?.authenticated && data?.user) syncSession(data);
      else updateUser({ ...payload, display_name: [payload.first_name, payload.last_name].filter(Boolean).join(" ") });
      setTouched(false);
      setSaved(
        `Guardado. En la app apareces como ${getPersonName({ ...payload, ...next }) || payload.first_name}.`
      );
    } catch (err) {
      setError(
        firstError(err, "first_name") ||
          firstError(err, "last_name") ||
          getAuthErrorMessage(err, "No se pudo guardar tu nombre. Inténtalo de nuevo.")
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="min-w-0 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-6 xl:col-span-2">
      <div className="mb-5 space-y-2">
        <h2 className="text-base font-semibold tracking-tight text-[var(--ink)] sm:text-lg">
          Tu nombre
        </h2>
        <p className="text-sm text-[var(--muted)]">
          Así apareces en la app, por ejemplo en «Quién ha pagado».
        </p>
      </div>

      <form className="space-y-4" onSubmit={save} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-[var(--ink)]">
            Nombre
            <input
              type="text"
              name="first_name"
              autoComplete="given-name"
              maxLength={40}
              value={form.first_name}
              onChange={change("first_name")}
              placeholder="Tu nombre"
              className={FIELD}
            />
          </label>
          <label className="block text-sm font-medium text-[var(--ink)]">
            Apellidos <span className="font-normal text-[var(--muted)]">(opcional)</span>
            <input
              type="text"
              name="last_name"
              autoComplete="family-name"
              maxLength={60}
              value={form.last_name}
              onChange={change("last_name")}
              placeholder="Tus apellidos"
              className={FIELD}
            />
          </label>
        </div>

        {error ? (
          <p role="alert" className="rounded-2xl bg-[var(--red-soft)] px-4 py-3 text-sm text-[var(--red)]">
            {error}
          </p>
        ) : null}
        {saved ? (
          <p role="status" className="rounded-2xl bg-[var(--green-soft)] px-4 py-3 text-sm text-[var(--green)]">
            {saved}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-2xl bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--on-accent)] transition disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          {saving ? "Guardando…" : "Guardar"}
        </button>
      </form>
    </article>
  );
}
