import type { BudgetLine } from "@/features/budgets/summary";

export type Slice = {
  id: string;
  name: string;
  icon: string;
  color: string;
  /** cents */
  value: number;
  /** 0..1 of the month's spending */
  share: number;
};

export const OTHER_ID = "other";

/**
 * Spending per category, biggest first. Past `maxSlices`, the smallest ones
 * fold into a single "Other" slice so the chart stays readable.
 */
export function donutSlices(lines: BudgetLine[], maxSlices = 6): Slice[] {
  const spent = lines.filter((l) => l.spent > 0).sort((a, b) => b.spent - a.spent);
  const total = spent.reduce((sum, l) => sum + l.spent, 0);
  if (total === 0) return [];
  const toSlice = (l: BudgetLine): Slice => ({
    id: l.category.id,
    name: l.category.name,
    icon: l.category.icon,
    color: l.category.color,
    value: l.spent,
    share: l.spent / total,
  });
  if (spent.length <= maxSlices) return spent.map(toSlice);
  const kept = spent.slice(0, maxSlices - 1).map(toSlice);
  const rest = spent.slice(maxSlices - 1);
  const otherValue = rest.reduce((sum, l) => sum + l.spent, 0);
  return [
    ...kept,
    {
      id: OTHER_ID,
      name: `Other (${rest.length})`,
      icon: "•",
      color: "var(--muted-foreground)",
      value: otherValue,
      share: otherValue / total,
    },
  ];
}
