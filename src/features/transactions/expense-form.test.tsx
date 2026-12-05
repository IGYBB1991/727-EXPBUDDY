import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { Category, PaymentMethod } from "@/features/categories/api";
import { ExpenseForm, type ExpenseValues } from "./expense-form";

const cat = (id: string, name: string, i: number): Category => ({
  id,
  name,
  icon: "🏷️",
  color: "#000000",
  sort_order: i,
  archived: false,
  user_id: "u",
  created_at: "",
  updated_at: "",
});
const categories = [
  "Food",
  "Groceries",
  "Transport",
  "Housing",
  "Utilities",
  "Shopping",
  "Health",
  "Pets",
].map((n, i) => cat(n.toLowerCase(), n, i));
const methods: PaymentMethod[] = [
  {
    id: "cash",
    name: "Cash",
    kind: "cash",
    sort_order: 1,
    archived: false,
    user_id: "u",
    created_at: "",
    updated_at: "",
  },
];
const defaults: ExpenseValues = {
  amount: "",
  categoryId: "food",
  txnDate: "2026-12-05",
  paymentMethodId: null,
  note: "",
};

describe("ExpenseForm", () => {
  it("focuses the amount and saves with the chosen category and method", async () => {
    const onSubmit = vi.fn();
    render(
      <ExpenseForm
        categories={categories}
        paymentMethods={methods}
        defaultValues={defaults}
        submitLabel="Save"
        onSubmit={onSubmit}
      />,
    );
    expect(screen.getByLabelText("Amount")).toHaveFocus();
    expect(screen.getByLabelText("Amount")).toHaveAttribute("inputmode", "decimal");
    await userEvent.type(screen.getByLabelText("Amount"), "4.20");
    await userEvent.click(screen.getByRole("radio", { name: /Transport/ }));
    await userEvent.click(screen.getByRole("radio", { name: "Cash" }));
    await userEvent.type(screen.getByLabelText("Note"), "MRT");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenCalledWith(
      {
        amount: "4.20",
        categoryId: "transport",
        txnDate: "2026-12-05",
        paymentMethodId: "cash",
        note: "MRT",
      },
      expect.anything(),
    );
  });

  it("shows 6 category chips first, with a button for the rest", async () => {
    render(
      <ExpenseForm
        categories={categories}
        paymentMethods={methods}
        defaultValues={defaults}
        submitLabel="Save"
        onSubmit={vi.fn()}
      />,
    );
    expect(
      screen.getAllByRole("radio", {
        name: /Food|Groceries|Transport|Housing|Utilities|Shopping|Health|Pets/,
      }),
    ).toHaveLength(6);
    await userEvent.click(screen.getByRole("button", { name: "All 8" }));
    expect(screen.getByRole("radio", { name: /Pets/ })).toBeInTheDocument();
  });

  it("refuses a missing or invalid amount", async () => {
    const onSubmit = vi.fn();
    render(
      <ExpenseForm
        categories={categories}
        paymentMethods={methods}
        defaultValues={defaults}
        submitLabel="Save"
        onSubmit={onSubmit}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Enter an amount, like 12.50")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("lets you clear the optional payment method by tapping it again", async () => {
    const onSubmit = vi.fn();
    render(
      <ExpenseForm
        categories={categories}
        paymentMethods={methods}
        defaultValues={{ ...defaults, amount: "1", paymentMethodId: "cash" }}
        submitLabel="Save"
        onSubmit={onSubmit}
      />,
    );
    await userEvent.click(screen.getByRole("radio", { name: "Cash" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit.mock.calls[0]![0].paymentMethodId).toBeNull();
  });
});
