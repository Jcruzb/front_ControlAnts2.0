import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { BudgetMonthContext, MONTH_NAMES } from "./budget-month-context";
import { AuthContext } from "./auth-context";
import api from "../services/api";
import { calendarWindow, rangeLabel } from "../utils/period";

// Mes activo de la app. El periodo puede no coincidir con el mes natural (modo
// nómina): el backend dice cuál es el periodo en curso y qué fechas abarca cada uno.
export function BudgetMonthProvider({ children }) {
  const auth = useContext(AuthContext);
  const userId = auth?.user?.id ?? null;
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [period, setPeriod] = useState(null); // respuesta de /period/
  const [windows, setWindows] = useState({}); // "AAAA-M" -> fechas del periodo
  const moved = useRef(false); // la persona ya ha elegido mes: no se lo cambiamos

  const select = (nextYear, nextMonth) => {
    moved.current = true;
    setYear(nextYear);
    setMonth(nextMonth);
  };

  const goPrevMonth = () => (month === 1 ? select(year - 1, 12) : select(year, month - 1));
  const goNextMonth = () => (month === 12 ? select(year + 1, 1) : select(year, month + 1));

  const refreshPeriod = useCallback(async () => {
    if (!userId) return null;
    try {
      // El cliente `api` ya devuelve el cuerpo de la respuesta, no el objeto de axios.
      const data = await api.get("/period/", { params: { year, month } });
      if (!data || typeof data !== "object" || !data.current) return null;
      setPeriod(data);
      setWindows((current) => ({
        ...current,
        ...(data.window ? { [`${data.window.year}-${data.window.month}`]: data.window } : {}),
        ...(data.current ? { [`${data.current.year}-${data.current.month}`]: data.current } : {}),
      }));
      return data;
    } catch {
      return null; // sin red o backend antiguo: se sigue con el mes natural
    }
  }, [userId, year, month]);

  useEffect(() => {
    let alive = true;
    refreshPeriod().then((data) => {
      // Primera carga: abrir la app en el periodo en curso, no en el mes natural.
      if (alive && data?.current && !moved.current) {
        moved.current = true;
        setYear(data.current.year);
        setMonth(data.current.month);
      }
    });
    return () => {
      alive = false;
    };
  }, [refreshPeriod]);

  useEffect(() => {
    if (!userId) {
      moved.current = false;
      setPeriod(null);
      setWindows({});
    }
  }, [userId]);

  const currentYear = period?.current?.year ?? now.getFullYear();
  const currentMonth = period?.current?.month ?? now.getMonth() + 1;
  const periodWindow = useMemo(
    () => windows[`${year}-${month}`] || calendarWindow(year, month),
    [windows, year, month]
  );

  return (
    <BudgetMonthContext.Provider
      value={{
        year,
        month,
        setYear: (value) => {
          moved.current = true;
          setYear(value);
        },
        setMonth: (value) => {
          moved.current = true;
          setMonth(value);
        },
        goPrevMonth,
        goNextMonth,
        resetToCurrentMonth: () => select(currentYear, currentMonth),
        monthLabel: `${MONTH_NAMES[month - 1]} ${year}`,
        monthNames: MONTH_NAMES,
        currentYear,
        currentMonth,
        // Fechas reales del periodo seleccionado y ajustes de cómo empieza el mes.
        periodWindow,
        periodRange: rangeLabel(periodWindow),
        periodSettings: period,
        refreshPeriod,
      }}
    >
      {children}
    </BudgetMonthContext.Provider>
  );
}
