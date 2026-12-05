import type { Category } from "@/features/categories/api";
import { buildBudgetSummary, daysLeftFor } from "./summary";

const cat = (id: string, archived = false): Category => ({
  id,
  name: id,
  icon: "🏷️",
  color: "#000000",
  archived,
  sort_order: 0,
  user_id: "u",
  created_at: "",
  updated_at: "",
});

describe("daysLeftFor", () => {
  it("counts today in the current month, the whole month ahead, and nothing for the past", () => {
    expect(daysLeftFor("2026-12-01", "2026-12-05")).toBe(27);
    expect(daysLeftFor("2027-02-01", "2026-12-05")).toBe(28);
    expect(daysLeftFor("2026-11-01", "2026-12-05")).toBeNull();
  });
});

describe("buildBudgetSummary", () => {
  // Worked by hand:
  //   Food:   budget 400 with rollover. Nov spent 350 → 50 carries in. Dec spent 300.50 of 450 → 66.8% green.
  //   Taxi:   budget 100. Dec spent 95 → 95% amber.
  //   Coffee: no budget. Dec spent 20.
  //   Old:    archived, nothing in Dec → hidden.
  //   Totals: spent 415.50 in all. Budgeted: 395.50 of 550, remaining 154.50 → 71.9% green.
  const summary = buildBudgetSummary({
    categories: [cat("food"), cat("taxi"), cat("coffee"), cat("old", true)],
    budgets: [
      { category_id: "food", effective_from: "2026-11-01", amount: 400, rollover: true },
      { category_id: "taxi", effective_from: "2026-12-01", amount: 100, rollover: false },
    ],
    spend: [
      { category_id: "food", month: "2026-11-01", total: 350 },
      { category_id: "food", month: "2026-12-01", total: 300.5 },
      { category_id: "taxi", month: "2026-12-01", total: 95 },
      { category_id: "coffee", month: "2026-12-01", total: 20 },
      { category_id: "taxi", month: "2026-11-01", total: 999 },
    ],
    month: "2026-12-01",
    today: "2026-12-05",
  });

  it("builds a line per category, hiding archived ones that don't matter this month", () => {
    expect(summary.lines.map((l) => l.category.id)).toEqual(["food", "taxi", "coffee"]);
  });

  it("works out each category with rollover", () => {
    const [food, taxi, coffee] = summary.lines;
    expect(food).toMatchObject({ limit: 40000, carry: 5000, spent: 30050 });
    expect(food!.status).toMatchObject({
      available: 45000,
      remaining: 14950,
      state: "good",
      dailyAllowance: 553,
    });
    expect(taxi!.status).toMatchObject({ remaining: 500, state: "warning" });
    expect(coffee).toMatchObject({ limit: null, status: null, spent: 2000 });
  });

  it("adds up the month", () => {
    expect(summary).toMatchObject({
      daysLeft: 27,
      totalAvailable: 55000,
      totalSpent: 41550,
      budgetedSpent: 39550,
      unbudgetedSpent: 2000,
    });
    expect(summary.status).toMatchObject({ remaining: 15450, state: "good" });
  });

  it("doesn't count spending outside budgets as going over", () => {
    const s = buildBudgetSummary({
      categories: [cat("food"), cat("taxi")],
      budgets: [{ category_id: "food", effective_from: "2026-11-01", amount: 400, rollover: false }],
      spend: [
        { category_id: "food", month: "2026-11-01", total: 350 },
        { category_id: "taxi", month: "2026-11-01", total: 100 },
      ],
      month: "2026-11-01",
      today: "2026-12-05",
    });
    expect(s.totalSpent).toBe(45000);
    expect(s.status).toMatchObject({ remaining: 5000, state: "warning", dailyAllowance: null });
  });

  it("has no overall status when nothing is budgeted", () => {
    const empty = buildBudgetSummary({
      categories: [cat("food")],
      budgets: [],
      spend: [{ category_id: "food", month: "2026-12-01", total: 5 }],
      month: "2026-12-01",
      today: "2026-12-05",
    });
    expect(empty.status).toBeNull();
    expect(empty.unbudgetedSpent).toBe(500);
  });
});
