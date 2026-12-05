// Pure budget arithmetic. Everything is in whole cents and dates are
// 'YYYY-MM-DD' strings, so the results never depend on floating point or the
// device's timezone.
import { formatMoney } from "@/lib/format";
import { toCents } from "@/lib/money";

export type BudgetRow = {
  category_id: string;
  amount: number;
  rollover: boolean;
  effective_from: string;
};

export type BudgetState = "good" | "warning" | "over";

/** How far back a rollover chain looks. Older leftovers stop carrying. */
export const ROLLOVER_MONTHS = 12;

// ---- Calendar ----------------------------------------------------------------

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const index = y! * 12 + (m! - 1) + n;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}-01`;
}

export function daysInMonth(date: string): number {
  const [y, m] = date.split("-").map(Number);
  return new Date(Date.UTC(y!, m!, 0)).getUTCDate();
}

export function monthEnd(date: string): string {
  return `${date.slice(0, 7)}-${String(daysInMonth(date)).padStart(2, "0")}`;
}

/** Days left in the month, counting today. 05 Dec → 27. */
export function daysLeftInMonth(today: string): number {
  return daysInMonth(today) - Number(today.slice(8, 10)) + 1;
}

/**
 * The same stretch of this month and last month: 1st to today, and 1st to
 * the same day last month. If last month is shorter (31 Mar), it stops at its
 * last day (1 to 28 Feb).
 */
export function monthToDateRanges(today: string) {
  const day = Number(today.slice(8, 10));
  const previousStart = addMonths(`${today.slice(0, 7)}-01`, -1);
  const previousDay = Math.min(day, daysInMonth(previousStart));
  return {
    current: { from: `${today.slice(0, 7)}-01`, to: today },
    previous: {
      from: previousStart,
      to: `${previousStart.slice(0, 8)}${String(previousDay).padStart(2, "0")}`,
    },
  };
}

/** "S$120.00 less than this time last month", or null when both are zero. */
export function compareWithLastMonth(currentCents: number, previousCents: number): string | null {
  if (currentCents === 0 && previousCents === 0) return null;
  const diff = currentCents - previousCents;
  if (diff === 0) return "The same as this time last month";
  return `${formatMoney(Math.abs(diff) / 100)} ${diff < 0 ? "less" : "more"} than this time last month`;
}

// ---- Which budget applies -----------------------------------------------------

/** The budget row in force for a category in a month: the latest one that started on or before it. */
export function activeBudget(rows: BudgetRow[], categoryId: string, month: string): BudgetRow | undefined {
  let best: BudgetRow | undefined;
  for (const r of rows) {
    if (r.category_id !== categoryId || r.effective_from > month) continue;
    if (!best || r.effective_from > best.effective_from) best = r;
  }
  return best;
}

/** The limit in cents, or null when there is no budget (no row, or amount 0). */
export function limitCents(row: BudgetRow | undefined): number | null {
  if (!row) return null;
  const cents = toCents(row.amount);
  return cents > 0 ? cents : null;
}

export type SpendLookup = (categoryId: string, month: string) => number;

/**
 * What carries into `month` for a category. Only when that month's budget has
 * rollover on: it brings what was left last month (last month's limit plus its
 * own carry, minus what was spent). Overspending carries as a negative amount.
 * The chain stops at a month with no budget, with rollover off, or after
 * ROLLOVER_MONTHS.
 */
export function carryInto(
  rows: BudgetRow[],
  spent: SpendLookup,
  categoryId: string,
  month: string,
  depth = ROLLOVER_MONTHS,
): number {
  const row = activeBudget(rows, categoryId, month);
  if (depth <= 0 || !row?.rollover || limitCents(row) === null) return 0;
  const previous = addMonths(month, -1);
  const previousLimit = limitCents(activeBudget(rows, categoryId, previous));
  if (previousLimit === null) return 0;
  const previousAvailable = previousLimit + carryInto(rows, spent, categoryId, previous, depth - 1);
  return previousAvailable - spent(categoryId, previous);
}

// ---- Status ---------------------------------------------------------------------

export type BudgetStatus = {
  /** limit + carry */
  available: number;
  spent: number;
  remaining: number;
  /** spent ÷ available; Infinity when nothing is available but something was spent */
  ratio: number;
  state: BudgetState;
  /** remaining ÷ days left, or null when days left is not given (a past month) */
  dailyAllowance: number | null;
};

/** Green under 80%, amber from 80% up to and including 100%, red over 100%. */
export function budgetStatus(input: {
  limit: number;
  carry?: number;
  spent: number;
  daysLeft?: number | null;
}): BudgetStatus {
  const available = input.limit + (input.carry ?? 0);
  const spent = input.spent;
  const remaining = available - spent;
  const ratio = available > 0 ? spent / available : spent > 0 || available < 0 ? Infinity : 1;
  const state: BudgetState = ratio > 1 ? "over" : ratio >= 0.8 ? "warning" : "good";
  const daysLeft = input.daysLeft ?? null;
  const dailyAllowance =
    daysLeft === null || daysLeft <= 0 ? null : remaining > 0 ? Math.floor(remaining / daysLeft) : 0;
  return { available, spent, remaining, ratio, state, dailyAllowance };
}
