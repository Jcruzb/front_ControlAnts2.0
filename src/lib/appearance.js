import { useEffect, useState } from "react";

const KEY = "controlants.hogar.apariencia";

function stored() {
  try {
    return localStorage.getItem(KEY) || "system";
  } catch {
    return "system";
  }
}

/** Apariencia de la app: "system", "light" o "dark". */
export function useAppearance() {
  const [choice, setChoice] = useState(stored);
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? true,
  );
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!media) return undefined;
    const update = () => setSystemDark(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  function select(value) {
    setChoice(value);
    try {
      localStorage.setItem(KEY, value);
    } catch {
      /* La preferencia sigue valiendo en esta sesión. */
    }
  }
  return {
    choice,
    select,
    tone: choice === "system" ? (systemDark ? "dark" : "light") : choice,
  };
}
