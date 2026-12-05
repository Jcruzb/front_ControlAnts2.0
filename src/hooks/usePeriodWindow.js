import { useContext } from "react";
import { BudgetMonthContext } from "../context/budget-month-context";
import { calendarWindow } from "../utils/period";

// Fechas del periodo (año, mes). Fuera del proveedor, o si aún no se han cargado,
// vale el mes natural.
export function usePeriodWindow(year, month) {
  const window = useContext(BudgetMonthContext)?.periodWindow;
  if (window && window.year === Number(year) && window.month === Number(month)) return window;
  return calendarWindow(Number(year), Number(month));
}
