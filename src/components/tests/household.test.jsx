import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import Checkout from "../../household/Checkout";
import Tasks from "../../household/Tasks";
import { add } from "../../household/service";

vi.mock("../../household/service", () => ({ add: vi.fn(), edit: vi.fn() }));
const products = [
  {
    id: 5,
    name: "Leche",
    location: "pantry",
    wanted: 6,
    stock: 1,
    unit: "briks",
    version: 7,
  },
];
async function run(action) {
  try {
    await action();
    return true;
  } catch {
    return false;
  }
}
beforeEach(() => {
  sessionStorage.clear();
  vi.clearAllMocks();
});

it("preserves the reviewed partial quantities and key after losing the response and reopening the page", async () => {
  add
    .mockRejectedValueOnce(new Error("network"))
    .mockResolvedValueOnce({ id: 7 });
  const props = { products, run, scope: "family-user" };
  const first = render(<Checkout {...props} />);
  fireEvent.change(screen.getByLabelText("Leche · briks compradas"), {
    target: { value: "4" },
  });
  fireEvent.click(screen.getByText("Revisar compra"));
  fireEvent.click(screen.getByText("Confirmar compra"));
  await waitFor(() => expect(add).toHaveBeenCalledTimes(1));
  first.unmount();
  render(<Checkout {...props} />);
  fireEvent.click(screen.getByText("Confirmar compra"));
  await waitFor(() =>
    expect(
      sessionStorage.getItem("controlants.checkout.family-user"),
    ).toBeNull(),
  );
  expect(add.mock.calls[0]).toEqual(add.mock.calls[1]);
  expect(add.mock.calls[0][1].lines).toEqual([
    { product: 5, version: 7, quantity: 4 },
  ]);
});

it("shows only the current member's open tasks under Mis tareas", () => {
  const members = [
    { id: 1, display_name: "Ana" },
    { id: 2, display_name: "Juan" },
  ];
  const tasks = [
    { id: 1, title: "Puerta del ascensor", assignee: 1, state: "waiting" },
    { id: 2, title: "Montar la cama", assignee: 2, state: "open" },
    { id: 3, title: "Factura revisada", assignee: 1, state: "done" },
  ];
  render(
    <Tasks
      members={members}
      tasks={tasks}
      products={[]}
      user={{ id: 1 }}
      run={run}
    />,
  );
  fireEvent.change(screen.getByLabelText("Mostrar"), {
    target: { value: "mine" },
  });
  expect(screen.getByText("Puerta del ascensor")).toBeInTheDocument();
  expect(screen.queryByText("Montar la cama")).not.toBeInTheDocument();
  expect(screen.queryByText("Factura revisada")).not.toBeInTheDocument();
});
