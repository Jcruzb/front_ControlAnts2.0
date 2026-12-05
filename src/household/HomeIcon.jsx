const paths = {
  Inicio: "M3 11 12 3l9 8 M5 10v10h5v-6h4v6h5V10",
  Compra: "M3 4h3l3 11h10l2-8H7 M11 20h.1 M18 20h.1",
  Tareas: "M9 5H5v16h14V5h-4 M9 3h6v4H9z M8 13l2 2 5-5",
  Inventario: "M3 8l9-5 9 5-9 5z M3 8v9l9 5 9-5V8 M12 13v9",
  Dinero: "M3 6h18v13H3z M3 10h18 M15 15h3",
  Resumen: "M3 6h18v13H3z M3 10h18 M15 15h3",
  Guardados: "M6 3h12v18l-6-4-6 4z",
  Ocio: "M3 8h18v12H3z M3 8l-1-4 17-3 1 4z M7 3l3 4 M13 2l3 4",
  Presupuesto: "M12 3a9 9 0 1 0 9 9h-9z M14 3v7h7",
  Gastos: "M12 4v16 M6 14l6 6 6-6",
  Ingresos: "M12 20V4 M6 10l6-6 6 6",
  "Gastos fijos": "M4 9a8 8 0 0 1 14-3l2 2 M20 4v4h-4 M20 15a8 8 0 0 1-14 3l-2-2 M4 20v-4h4",
  Financiaciones: "M3 7h18v11H3z M3 11h18 M7 15h4",
  Dashboard: "M5 20V11 M12 20V4 M19 20v-6",
  Categorías: "M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z",
  Nilo: "M4 5h16v11H9l-5 4z M9 10h.1 M12 10h.1 M15 10h.1",
  Copiloto: "M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z",
  "Mi cuenta": "M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M4 21q0-7 8-7t8 7",
  Más: "M5 12h.1 M12 12h.1 M19 12h.1",
  Salir: "M10 4H5v16h5 M14 8l4 4-4 4 M18 12H9",
  tick: "M5 12l4 4 10-10",
  alert: "M5 16h14l-2-3V9a5 5 0 0 0-10 0v4z M10 19q2 3 4 0",
  person: "M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M4 21q0-7 8-7t8 7",
  plus: "M12 5v14 M5 12h14",
  mic: "M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5 11a7 7 0 0 0 14 0 M12 18v3",
  trash: "M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v6 M14 11v6",
  dots: "M5 12h.1 M12 12h.1 M19 12h.1",
  close: "M6 6l12 12 M18 6L6 18",
  repeat: "M4 9a8 8 0 0 1 14-3l2 2 M20 4v4h-4 M20 15a8 8 0 0 1-14 3l-2-2 M4 20v-4h4",
  chevron: "M9 5l7 7-7 7",
  ticket: "M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6",
  send: "M12 19V5 M6 11l6-6 6 6",
};
export default function HomeIcon({ name, className = "icon" }) {
  return (
    <svg
      className={className}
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
