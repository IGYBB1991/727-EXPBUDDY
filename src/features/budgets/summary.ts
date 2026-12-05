// Puts budgets and spending together for one month: one line per category,
// plus the month's totals. Pure, so it is tested without a database.
import type { Category } from "@/features/categories/api";
import { toCents } from "@/lib/money";
import {
  activeBudget,
  budgetStatus,
  carryInto,
  daysInMonth,
  daysLeftInMonth,
  limitCents,
  type BudgetRow,
  type BudgetStatus,
  type SpendLookup,
} from "./budget-math";

export type SpendRow = { category_id: string; month: string; total: number };

export type BudgetLine = {
  category: Category;
  row: BudgetRow | undefined;
  /** cents, or null when the category has no budget this month */
  limit: number | null;
  carry: number;
  spent: number;
  status: BudgetStatus | null;
};

export type BudgetSummary = {
  month: string;
  /** null for a past month */
  daysLeft: number | null;
  lines: BudgetLine[];
  /** Sum of limit + carry over the categories that have a budget. */
  totalAvailable: number;
  /** Everything spent in the month, with or without a budget. */
  totalSpent: number;
  /** The part of totalSpent in categories that have a budget. */
  budgetedSpent: number;
  /** The part of totalSpent in categories without a budget. */
  unbudgetedSpent: number;
  /**
   * Status of budgetedSpent against totalAvailable; null when nothing is
   * budgeted. Spending outside budgets is left out, so it can't push the
   * overall picture into "over" when every budget is fine.
   */
  status: BudgetStatus | null;
};

export function spendLookup(rows: SpendRow[]): SpendLookup {
  const map = new Map<string, number>();
  for (const r of rows) {
    const key = `${r.category_id}|${r.month}`;
    map.set(key, (map.get(key) ?? 0) + toCents(r.total));
  }
  return (categoryId, month) => map.get(`${categoryId}|${month}`) ?? 0;
}

/** Days left for budgeting in `month`, seen from `today`. */
export function daysLeftFor(month: string, today: string): number | null {
  const current = `${today.slice(0, 7)}-01`;
  if (month === current) return daysLeftInMonth(today);
  return month > current ? daysInMonth(month) : null;
}

export function buildBudgetSummary(input: {
  categories: Category[];
  budgets: BudgetRow[];
  spend: SpendRow[];
  month: string;
  today: string;
}): BudgetSummary {
  const { categories, budgets, spend, month, today } = input;
  const spent = spendLookup(spend);
  const daysLeft = daysLeftFor(month, today);
  const lines: BudgetLine[] = [];
  let totalAvailable = 0;
  let budgetedSpent = 0;

  for (const category of categories) {
    const row = activeBudget(budgets, category.id, month);
    const limit = limitCents(row);
    const spentHere = spent(category.id, month);
    // Archived categories only show up while they still matter this month.
    if (category.archived && limit === null && spentHere === 0) continue;
    const carry = limit === null ? 0 : carryInto(budgets, spent, category.id, month);
    const status = limit === null ? null : budgetStatus({ limit, carry, spent: spentHere, daysLeft });
    if (status) {
      totalAvailable += status.available;
      budgetedSpent += spentHere;
    }
    lines.push({ category, row, limit, carry, spent: spentHere, status });
  }

  const totalSpent = spend.filter((r) => r.month === month).reduce((sum, r) => sum + toCents(r.total), 0);
  const anyBudget = lines.some((l) => l.status);
  return {
    month,
    daysLeft,
    lines,
    totalAvailable,
    totalSpent,
    budgetedSpent,
    unbudgetedSpent: totalSpent - budgetedSpent,
    status: anyBudget ? budgetStatus({ limit: totalAvailable, spent: budgetedSpent, daysLeft }) : null,
  };
}
