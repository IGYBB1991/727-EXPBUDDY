import type { Tables } from "@/lib/database.types";
import { sumAmounts } from "@/lib/money";

export type Transaction = Tables<"transactions">;

export type TransactionFilters = {
  search: string;
  categoryId: string | null;
  paymentMethodId: string | null;
  from: string | null; // 'YYYY-MM-DD', inclusive
  to: string | null;
};

export const NO_FILTERS: TransactionFilters = {
  search: "",
  categoryId: null,
  paymentMethodId: null,
  from: null,
  to: null,
};

export function hasFilters(f: TransactionFilters) {
  return Boolean(f.search.trim() || f.categoryId || f.paymentMethodId || f.from || f.to);
}

// The same rules the database query uses, so an expense added or edited on
// screen lands in (or leaves) the right lists straight away.
export function matchesFilters(t: Transaction, f: TransactionFilters): boolean {
  const search = f.search.trim().toLowerCase();
  if (search && !(t.note ?? "").toLowerCase().includes(search)) return false;
  if (f.categoryId && t.category_id !== f.categoryId) return false;
  if (f.paymentMethodId && t.payment_method_id !== f.paymentMethodId) return false;
  if (f.from && t.txn_date < f.from) return false;
  if (f.to && t.txn_date > f.to) return false;
  return true;
}

// Newest first: by date, then by when it was entered.
export function compareTransactions(a: Transaction, b: Transaction): number {
  if (a.txn_date !== b.txn_date) return a.txn_date < b.txn_date ? 1 : -1;
  if (a.created_at !== b.created_at) return a.created_at < b.created_at ? 1 : -1;
  return a.id < b.id ? 1 : -1;
}

export type DayGroup = { date: string; total: number; transactions: Transaction[] };

export function groupByDay(transactions: Transaction[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const t of transactions) {
    const last = groups.at(-1);
    if (last && last.date === t.txn_date) last.transactions.push(t);
    else groups.push({ date: t.txn_date, total: 0, transactions: [t] });
  }
  for (const g of groups) g.total = sumAmounts(g.transactions.map((t) => t.amount));
  return groups;
}

// The 6 most-used categories first (by recent use, then most recent), then
// the rest in the user's own order.
export function mostUsedFirst<C extends { id: string; sort_order: number; name: string }>(
  categories: C[],
  usage: Array<{ category_id: string | null; use_count: number | null; last_used: string | null }>,
  count = 6,
): C[] {
  const byId = new Map(usage.map((u) => [u.category_id, u]));
  const used = categories
    .filter((c) => (byId.get(c.id)?.use_count ?? 0) > 0)
    .sort((a, b) => {
      const ua = byId.get(a.id)!;
      const ub = byId.get(b.id)!;
      if (ua.use_count !== ub.use_count) return (ub.use_count ?? 0) - (ua.use_count ?? 0);
      return (ub.last_used ?? "").localeCompare(ua.last_used ?? "");
    })
    .slice(0, count);
  const top = new Set(used.map((c) => c.id));
  const rest = categories.filter((c) => !top.has(c.id)).sort((a, b) => a.sort_order - b.sort_order);
  return [...used, ...rest];
}
