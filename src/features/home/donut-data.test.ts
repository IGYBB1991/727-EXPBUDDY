import type { BudgetLine } from "@/features/budgets/summary";
import type { Category } from "@/features/categories/api";
import { donutSlices, OTHER_ID } from "./donut-data";

const line = (id: string, spent: number): BudgetLine => ({
  category: { id, name: id, icon: "🏷️", color: `#${id.padStart(6, "0")}` } as Category,
  row: undefined,
  limit: null,
  carry: 0,
  spent,
  status: null,
});

describe("donutSlices", () => {
  it("ranks categories by spending and leaves out the ones with none", () => {
    const slices = donutSlices([line("a", 100), line("b", 300), line("c", 0)]);
    expect(slices.map((s) => [s.id, s.value, s.share])).toEqual([
      ["b", 300, 0.75],
      ["a", 100, 0.25],
    ]);
  });

  it("folds the smallest into Other past the limit", () => {
    const lines = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => line(String(n), n * 100));
    const slices = donutSlices(lines, 6);
    expect(slices).toHaveLength(6);
    expect(slices.slice(0, 5).map((s) => s.id)).toEqual(["8", "7", "6", "5", "4"]);
    expect(slices[5]).toMatchObject({ id: OTHER_ID, name: "Other (3)", value: 600 });
    expect(slices.reduce((sum, s) => sum + s.share, 0)).toBeCloseTo(1);
  });

  it("is empty when nothing was spent", () => {
    expect(donutSlices([line("a", 0)])).toEqual([]);
  });
});
