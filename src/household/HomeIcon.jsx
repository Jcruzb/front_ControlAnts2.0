const paths = {
  Inicio: "M3 11 12 3l9 8 M5 10v10h5v-6h4v6h5V10",
  Compra: "M3 4h3l3 11h10l2-8H7 M11 20h.1 M18 20h.1",
  Tareas: "M9 5H5v16h14V5h-4 M9 3h6v4H9z M8 13l2 2 5-5",
  Inventario: "M3 8l9-5 9 5-9 5z M3 8v9l9 5 9-5V8 M12 13v9",
  Dinero: "M3 6h18v13H3z M3 10h18 M15 15h3",
  Guardados: "M6 3h12v18l-6-4-6 4z",
  Ocio: "M3 8h18v12H3z M3 8l-1-4 17-3 1 4z M7 3l3 4 M13 2l3 4",
  Más: "M5 12h1 M11.5 12h1 M18 12h1",
  brand: "M4 20V9l8-6 8 6v11 M8 20v-7l4-3 4 3v7 M4 20h16",
  tick: "M5 12l4 4 10-10",
  alert: "M5 16h14l-2-3V9a5 5 0 0 0-10 0v4z M10 19q2 3 4 0",
  person: "M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M4 21q0-7 8-7t8 7",
  plus: "M12 5v14 M5 12h14",
};
export default function HomeIcon({ name }) {
  return (
    <svg
      className="icon"
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name] || paths.alert} />
    </svg>
  );
}
