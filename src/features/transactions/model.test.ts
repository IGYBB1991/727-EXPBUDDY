import {
  compareTransactions,
  groupByDay,
  matchesFilters,
  mostUsedFirst,
  NO_FILTERS,
  type Transaction,
} from "./model";

function txn(over: Partial<Transaction>): Transaction {
  return {
    id: "t",
    user_id: "u",
    category_id: "food",
    payment_method_id: null,
    txn_date: "2026-12-05",
    amount: 10,
    note: null,
    recurring_rule_id: null,
    created_at: "2026-12-05T01:00:00Z",
    updated_at: "2026-12-05T01:00:00Z",
    ...over,
  };
}

describe("matchesFilters", () => {
  it("matches everything with no filters", () => {
    expect(matchesFilters(txn({}), NO_FILTERS)).toBe(true);
  });
  it("searches notes, ignoring case", () => {
    expect(matchesFilters(txn({ note: "Kopi at Tiong Bahru" }), { ...NO_FILTERS, search: "kopi" })).toBe(
      true,
    );
    expect(matchesFilters(txn({ note: null }), { ...NO_FILTERS, search: "kopi" })).toBe(false);
  });
  it("filters by category, payment method and date range (inclusive)", () => {
    const t = txn({ category_id: "food", payment_method_id: "cash", txn_date: "2026-12-05" });
    expect(matchesFilters(t, { ...NO_FILTERS, categoryId: "travel" })).toBe(false);
    expect(matchesFilters(t, { ...NO_FILTERS, paymentMethodId: "cash" })).toBe(true);
    expect(matchesFilters(t, { ...NO_FILTERS, from: "2026-12-05", to: "2026-12-05" })).toBe(true);
    expect(matchesFilters(t, { ...NO_FILTERS, from: "2026-12-06" })).toBe(false);
    expect(matchesFilters(t, { ...NO_FILTERS, to: "2026-12-04" })).toBe(false);
  });
});

describe("groupByDay", () => {
  it("groups consecutive days and totals them exactly", () => {
    const list = [
      txn({ id: "a", txn_date: "2026-12-05", amount: 0.1 }),
      txn({ id: "b", txn_date: "2026-12-05", amount: 0.2 }),
      txn({ id: "c", txn_date: "2026-12-03", amount: 5 }),
    ];
    expect(groupByDay(list).map((g) => [g.date, g.total, g.transactions.length])).toEqual([
      ["2026-12-05", 0.3, 2],
      ["2026-12-03", 5, 1],
    ]);
  });
});

describe("compareTransactions", () => {
  it("sorts newest date first, then latest entered", () => {
    const list = [
      txn({ id: "old", txn_date: "2026-12-01" }),
      txn({ id: "early", created_at: "2026-12-05T01:00:00Z" }),
      txn({ id: "late", created_at: "2026-12-05T09:00:00Z" }),
    ];
    expect(list.sort(compareTransactions).map((t) => t.id)).toEqual(["late", "early", "old"]);
  });
});

describe("mostUsedFirst", () => {
  const cats = ["a", "b", "c", "d", "e", "f", "g", "h"].map((id, i) => ({ id, name: id, sort_order: i }));
  it("puts the most-used first, up to 6, then the rest in order", () => {
    const usage = [
      { category_id: "h", use_count: 9, last_used: "2026-12-01" },
      { category_id: "c", use_count: 3, last_used: "2026-12-04" },
      { category_id: "e", use_count: 3, last_used: "2026-12-05" },
    ];
    expect(mostUsedFirst(cats, usage).map((c) => c.id)).toEqual(["h", "e", "c", "a", "b", "d", "f", "g"]);
  });
  it("caps the most-used group", () => {
    const usage = cats.map((c, i) => ({ category_id: c.id, use_count: i + 1, last_used: null }));
    expect(mostUsedFirst(cats, usage, 2).map((c) => c.id)).toEqual(["h", "g", "a", "b", "c", "d", "e", "f"]);
  });
  it("keeps the normal order when nothing has been used", () => {
    expect(mostUsedFirst(cats, []).map((c) => c.id)).toEqual(cats.map((c) => c.id));
  });
});
