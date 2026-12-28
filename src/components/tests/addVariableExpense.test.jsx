import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import AppShell from "../../app/AppShell";
import AddExpense from "../../pages/AddExpense";
import ExpensesList from "../../pages/ExpensesList";
import Budget from "../../pages/Budget";
import api from "../../services/api";
import { BudgetMonthContext, MONTH_NAMES } from "../../context/budget-month-context";

vi.mock("../../hooks/useAuth", () => ({ useAuth: () => ({ profile: { role: "member" }, user: { id: 8, first_name: "Prueba" }, family: { id: 1 }, logout: vi.fn() }) }));
vi.mock("../../copilot/components/FloatingCopilot", () => ({ default: () => null }));
vi.mock("../../services/api", () => ({
  default: { get: vi.fn(), post: vi.fn() },
  unwrapCollectionResponse: (data) => data,
  getApiErrorMessage: (error, fallback) => error?.message || fallback,
}));
vi.mock("../../services/categories", () => ({ getCategories: vi.fn(async () => [{ id: 4, name: "Categoría configurable" }]) }));
vi.mock("../../services/familyMembers", () => ({ getFamilyMembers: vi.fn(async () => [{ id: 8, first_name: "Prueba" }]) }));
vi.mock("../../services/categorySuggestion", () => ({ suggestCategory: vi.fn(async () => null) }));
vi.mock("../../utils/date", async (importOriginal) => ({ ...(await importOriginal()), getTodayLocalDate: () => "2026-12-28" }));

const selected = {
  year: 2027, month: 1, currentYear: 2027, currentMonth: 1,
  monthNames: MONTH_NAMES, monthLabel: "Enero 2027",
  periodWindow: { year: 2027, month: 1, starts_on: "2026-12-24", ends_on: "2027-01-23", by_payday: true },
  periodRange: "24 dic – 23 ene", setYear: vi.fn(), setMonth: vi.fn(),
  goNextMonth: vi.fn(), goPrevMonth: vi.fn(), resetToCurrentMonth: vi.fn(),
};

function open(path = "/expenses", period = selected) {
  return render(<BudgetMonthContext.Provider value={period}>
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/expenses" element={<AppShell finance><ExpensesList /></AppShell>} />
        <Route path="/budget" element={<AppShell finance><Budget /></AppShell>} />
        <Route path="/expenses/new" element={<AppShell finance><AddExpense /></AppShell>} />
        <Route path="*" element={<AppShell finance><p>Vista</p></AppShell>} />
      </Routes>
    </MemoryRouter>
  </BudgetMonthContext.Provider>);
}

function desktopLink() {
  return within(screen.getByRole("complementary")).getByRole("link", { name: "+ Añadir gasto" });
}

beforeEach(() => {
  vi.clearAllMocks();
  window.matchMedia = vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  api.get.mockImplementation(async (url) => {
    if (url === "/budget/") return { month_id: 9, recurring: [], planned: [], total_planned: "0", total_spent: "0" };
    if (url === "/income-plans/month/") return { month: { is_closed: false }, results: [] };
    return [];
  });
  api.post.mockReset();
});

describe("acceso a gasto variable en la web", () => {
  it.each(["/expenses", "/budget"])("ofrece el acceso de la barra lateral y conserva la cabecera móvil en %s", async (path) => {
    open(path);
    expect(desktopLink()).toHaveAttribute("href", "/expenses/new");
    expect(screen.getByRole("link", { name: "+ Gasto" })).toHaveAttribute("href", "/expenses/new");
    fireEvent.click(desktopLink());
    await screen.findByRole("heading", { name: "Añadir gasto" });
    expect(screen.queryByRole("link", { name: "+ Añadir gasto" })).toBeNull();
    expect(screen.queryByRole("link", { name: "+ Gasto" })).toBeNull();
    expect(screen.getByLabelText("Fecha")).toHaveValue("2026-12-28");
    expect(api.post).not.toHaveBeenCalled();
  });

  it("registra exactamente un gasto libre y vuelve a la lista del periodo que confirma el backend", async () => {
    let complete;
    api.post.mockReturnValue(new Promise((resolve) => { complete = resolve; }));
    open();
    fireEvent.click(desktopLink());
    await screen.findByRole("option", { name: "Categoría configurable" });
    fireEvent.change(screen.getByLabelText("Importe"), { target: { value: "12,34" } });
    fireEvent.change(screen.getByLabelText("Descripción"), { target: { value: "Gasto sintético" } });
    fireEvent.change(screen.getByLabelText("Categoría"), { target: { value: "4" } });
    const form = screen.getByRole("button", { name: "Guardar gasto" }).closest("form");
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post).toHaveBeenCalledWith("/expenses/", { amount: "12.34", description: "Gasto sintético", category: "4", date: "2026-12-28" });
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
    api.get.mockResolvedValue([{ id: 31, description: "Gasto sintético", amount: "12.34", category: 4, date: "2026-12-28" }]);
    complete({ id: 31, period: "2027-01" });
    await waitFor(() => expect(screen.getByText("Gasto sintético")).toBeInTheDocument());
    expect(selected.setYear).toHaveBeenCalledWith(2027);
    expect(selected.setMonth).toHaveBeenCalledWith(1);
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it("propone la fecha dentro del periodo histórico seleccionado sin usar el mes natural", async () => {
    const historical = { ...selected, year: 2026, month: 12, monthLabel: "Diciembre 2026",
      periodWindow: { year: 2026, month: 12, starts_on: "2026-11-24", ends_on: "2026-12-23", by_payday: true } };
    open("/expenses", historical);
    fireEvent.click(desktopLink());
    await screen.findByRole("option", { name: "Categoría configurable" });
    expect(screen.getByLabelText("Fecha")).toHaveValue("2026-12-23");
    fireEvent.change(screen.getByLabelText("Fecha"), { target: { value: "2026-12-28" } });
    expect(screen.getByLabelText("Fecha")).toHaveValue("2026-12-28");
    expect(api.post).not.toHaveBeenCalled();
  });

  it("rechaza importe inválido sin crear movimiento y permite cancelar", async () => {
    open();
    fireEvent.click(desktopLink());
    await screen.findByRole("option", { name: "Categoría configurable" });
    fireEvent.change(screen.getByLabelText("Importe"), { target: { value: "0" } });
    fireEvent.change(screen.getByLabelText("Categoría"), { target: { value: "4" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar gasto" }));
    expect(screen.getByText("Introduce un importe válido mayor que 0")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await screen.findByRole("heading", { name: "Gastos del mes" });
    expect(api.post).not.toHaveBeenCalled();
  });

  it.each(["/household?section=dinero", "/dashboard"])("no duplica el acceso de escritorio de %s", (path) => {
    open(path);
    expect(within(screen.getByRole("complementary")).queryByRole("link", { name: "+ Añadir gasto" })).toBeNull();
  });
});
