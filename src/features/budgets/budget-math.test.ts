import {
  activeBudget,
  addMonths,
  budgetStatus,
  carryInto,
  compareWithLastMonth,
  daysInMonth,
  daysLeftInMonth,
  limitCents,
  monthEnd,
  monthToDateRanges,
  type BudgetRow,
} from "./budget-math";

describe("calendar", () => {
  it("adds months across years", () => {
    expect(addMonths("2026-12-01", 1)).toBe("2027-01-01");
    expect(addMonths("2026-01-01", -1)).toBe("2025-12-01");
    expect(addMonths("2026-03-01", -14)).toBe("2025-01-01");
  });

  it("knows month lengths, including leap years", () => {
    expect(daysInMonth("2026-02-10")).toBe(28);
    expect(daysInMonth("2028-02-01")).toBe(29);
    expect(daysInMonth("2026-12-05")).toBe(31);
    expect(monthEnd("2026-04-03")).toBe("2026-04-30");
  });

  it("counts today among the days left", () => {
    expect(daysLeftInMonth("2026-12-05")).toBe(27);
    expect(daysLeftInMonth("2026-12-31")).toBe(1);
    expect(daysLeftInMonth("2026-02-01")).toBe(28);
  });
});

describe("monthToDateRanges", () => {
  it("compares the same days of last month", () => {
    expect(monthToDateRanges("2026-12-05")).toEqual({
      current: { from: "2026-12-01", to: "2026-12-05" },
      previous: { from: "2026-11-01", to: "2026-11-05" },
    });
  });

  it("stops at the end of a shorter month", () => {
    expect(monthToDateRanges("2026-03-31").previous).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(monthToDateRanges("2028-03-30").previous).toEqual({ from: "2028-02-01", to: "2028-02-29" });
    expect(monthToDateRanges("2026-12-31").previous).toEqual({ from: "2026-11-01", to: "2026-11-30" });
  });

  it("goes back across the new year", () => {
    expect(monthToDateRanges("2027-01-15").previous).toEqual({ from: "2026-12-01", to: "2026-12-15" });
  });
});

describe("compareWithLastMonth", () => {
  it("says less, more or the same", () => {
    expect(compareWithLastMonth(30000, 42000)).toBe("S$120.00 less than this time last month");
    expect(compareWithLastMonth(42050, 30000)).toBe("S$120.50 more than this time last month");
    expect(compareWithLastMonth(500, 500)).toBe("The same as this time last month");
    expect(compareWithLastMonth(0, 0)).toBeNull();
  });
});

const row = (category_id: string, effective_from: string, amount: number, rollover = false): BudgetRow => ({
  category_id,
  effective_from,
  amount,
  rollover,
});

describe("activeBudget", () => {
  const rows = [
    row("food", "2026-09-01", 400),
    row("food", "2026-11-01", 500),
    row("taxi", "2026-12-01", 80),
  ];

  it("uses the latest row that started on or before the month", () => {
    expect(activeBudget(rows, "food", "2026-10-01")?.amount).toBe(400);
    expect(activeBudget(rows, "food", "2026-11-01")?.amount).toBe(500);
    expect(activeBudget(rows, "food", "2027-03-01")?.amount).toBe(500);
    expect(activeBudget(rows, "food", "2026-08-01")).toBeUndefined();
    expect(activeBudget(rows, "taxi", "2026-11-01")).toBeUndefined();
  });

  it("treats an amount of 0 as no limit", () => {
    expect(limitCents(row("x", "2026-12-01", 0))).toBeNull();
    expect(limitCents(undefined)).toBeNull();
    expect(limitCents(row("x", "2026-12-01", 12.35))).toBe(1235);
  });
});

describe("carryInto", () => {
  const spendOf =
    (table: Record<string, number>) =>
    (category: string, month: string): number =>
      table[`${category}|${month}`] ?? 0;

  it("carries nothing when rollover is off", () => {
    const rows = [row("food", "2026-10-01", 400)];
    expect(carryInto(rows, spendOf({ "food|2026-10-01": 10000 }), "food", "2026-11-01")).toBe(0);
  });

  it("carries last month's leftover, and keeps chaining while rollover stays on", () => {
    const rows = [row("food", "2026-10-01", 400, true)];
    const spent = spendOf({ "food|2026-10-01": 35000, "food|2026-11-01": 38000 });
    // Oct: no budget in Sep, so nothing carries in. Left S$50.
    expect(carryInto(rows, spent, "food", "2026-10-01")).toBe(0);
    // Nov: 400 + 0 - 350 = 50 carried in.
    expect(carryInto(rows, spent, "food", "2026-11-01")).toBe(5000);
    // Dec: (400 + 50) - 380 = 70 carried in.
    expect(carryInto(rows, spent, "food", "2026-12-01")).toBe(7000);
  });

  it("carries an overspend as a negative amount", () => {
    const rows = [row("food", "2026-11-01", 400, true)];
    expect(carryInto(rows, spendOf({ "food|2026-11-01": 46000 }), "food", "2026-12-01")).toBe(-6000);
  });

  it("starts fresh after a month with rollover off", () => {
    const rows = [
      row("food", "2026-09-01", 400, true),
      row("food", "2026-10-01", 400),
      row("food", "2026-11-01", 400, true),
    ];
    const spent = spendOf({ "food|2026-09-01": 10000, "food|2026-10-01": 30000, "food|2026-11-01": 40000 });
    // Oct has rollover off: nothing carries into Oct, and Oct's leftover (100) carries into Nov.
    expect(carryInto(rows, spent, "food", "2026-10-01")).toBe(0);
    expect(carryInto(rows, spent, "food", "2026-11-01")).toBe(10000);
    expect(carryInto(rows, spent, "food", "2026-12-01")).toBe(10000);
  });

  it("carries nothing out of a month without a limit", () => {
    const rows = [row("food", "2026-10-01", 0), row("food", "2026-11-01", 300, true)];
    expect(carryInto(rows, spendOf({}), "food", "2026-11-01")).toBe(0);
  });

  it("stops after twelve months", () => {
    const rows = [row("food", "2020-01-01", 100, true)];
    // Nothing spent ever, so each month adds S$100 until the chain is capped.
    expect(carryInto(rows, spendOf({}), "food", "2026-12-01")).toBe(12 * 10000);
  });
});

describe("budgetStatus", () => {
  it("is green under 80%", () => {
    const s = budgetStatus({ limit: 50000, spent: 39999, daysLeft: 10 });
    expect(s).toMatchObject({ available: 50000, remaining: 10001, state: "good", dailyAllowance: 1000 });
  });

  it("is amber from 80% up to exactly 100%", () => {
    expect(budgetStatus({ limit: 50000, spent: 40000 }).state).toBe("warning");
    expect(budgetStatus({ limit: 50000, spent: 50000 }).state).toBe("warning");
    expect(budgetStatus({ limit: 50000, spent: 50000, daysLeft: 3 }).dailyAllowance).toBe(0);
  });

  it("is red over 100%, with a negative remaining and no daily allowance", () => {
    const s = budgetStatus({ limit: 50000, spent: 50001, daysLeft: 3 });
    expect(s).toMatchObject({ state: "over", remaining: -1, dailyAllowance: 0 });
  });

  it("includes rollover in what's available", () => {
    expect(budgetStatus({ limit: 40000, carry: 7000, spent: 38000 })).toMatchObject({
      available: 47000,
      remaining: 9000,
      state: "warning",
    });
    expect(budgetStatus({ limit: 40000, carry: -6000, spent: 34001 }).state).toBe("over");
  });

  it("is red when an overspend has eaten the whole budget", () => {
    expect(budgetStatus({ limit: 10000, carry: -12000, spent: 0 }).state).toBe("over");
    expect(budgetStatus({ limit: 10000, carry: -10000, spent: 1 }).ratio).toBe(Infinity);
  });

  it("has no daily allowance for past months", () => {
    expect(budgetStatus({ limit: 10000, spent: 0 }).dailyAllowance).toBeNull();
  });

  it("rounds the daily allowance down to the cent", () => {
    // S$100 over 3 days is S$33.33 a day, never S$33.34.
    expect(budgetStatus({ limit: 10000, spent: 0, daysLeft: 3 }).dailyAllowance).toBe(3333);
  });
});
