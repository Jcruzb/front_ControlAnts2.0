import { beforeEach, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import DebtPanel from "../DebtPanel";
import api from "../../services/api";
vi.mock("../../services/api", () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() }, getApiErrorMessage: () => "Error de conexión", unwrapCollectionResponse: (x) => x }));

const row = { id: 2, name: "Example cuota", active: true, amount: "100.00", due_day: 1 };
const debt = { id: 1, name: "Example card", kind: "revolving", balance: "800.00", balance_as_of: "2025-01-01", balance_estimated: false, monthly_payment: "100.00", due_day: 1, tin: "12", tae: "12.68", budget_links: [row], projection: { status: "paid", months: 9, total_interest: "40.00", total_paid: "840.00", first_principal: "92.00" } };

beforeEach(() => {
  api.get.mockReset().mockImplementation((url) => Promise.resolve(url === "/debts/" ? [debt] : url === "/recurring-payments/" ? [row] : []));
  api.post.mockReset(); api.patch.mockReset();
});

it("distinguishes confirmed, estimated and unknown balances; no budget double counting", async () => {
  api.get.mockImplementation((url) => Promise.resolve(url === "/debts/" ? [debt, { ...debt, id: 2, name: "Estimated", balance_estimated: true, balance: "90.00", budget_links: [] }, { ...debt, id: 3, name: "Unknown", balance: null, budget_links: [] }] : [row]));
  render(<DebtPanel admin />);
  await screen.findByText("Example card");
  expect(screen.getByText("Saldo registrado total (no estimado)")).toBeTruthy();
  expect(screen.getByText("Saldo estimado adicional")).toBeTruthy();
  expect(screen.getByText("Deudas sin saldo registrado")).toBeTruthy();
  expect(screen.getByText(/Example cuota · 100,00\s*€/)).toBeTruthy();
  expect(api.post).not.toHaveBeenCalled();
});

it("links an existing installment and retries a lost creation response with the same payload", async () => {
  api.get.mockImplementation((url) => Promise.resolve(url === "/debts/" ? [] : [row]));
  api.post.mockRejectedValueOnce(new Error("lost")).mockResolvedValueOnce({ id: 1 });
  render(<DebtPanel admin />);
  fireEvent.click(await screen.findByRole("button", { name: /Añadir deuda/ }));
  fireEvent.click(screen.getByLabelText(/Example cuota/));
  expect(screen.getByLabelText("Nombre")).toHaveValue("Example cuota");
  fireEvent.change(screen.getByLabelText("Saldo pendiente (€)"), { target: { value: "500,25" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar deuda" }));
  await screen.findByText("Error de conexión");
  expect(screen.getByLabelText("Nombre")).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
  expect(api.post.mock.calls[0]).toEqual(api.post.mock.calls[1]);
  expect(api.post.mock.calls[0][1]).toMatchObject({ balance: "500.25", recurring_ids: [2], monthly_payment: "100.00", due_day: 1 });
});

it("records principal and interest only in the debt ledger", async () => {
  api.post.mockResolvedValue({});
  render(<DebtPanel admin={false} />);
  fireEvent.click(await screen.findByRole("button", { name: "Actualizar saldo" }));
  expect(screen.getByText(/Solo modifica el saldo/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Importe total (€)"), { target: { value: "100" } });
  fireEvent.change(screen.getByLabelText("Capital amortizado (€)"), { target: { value: "92" } });
  fireEvent.change(screen.getByLabelText("Intereses pagados (€)"), { target: { value: "8" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar movimiento" }));
  await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
  expect(api.post.mock.calls[0][0]).toBe("/debts/1/movements/");
  expect(api.post.mock.calls[0][1]).toMatchObject({ kind: "payment", principal: "92", interest: "8", amount: "100" });
});
