import { Loader2, Receipt } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCategories, usePaymentMethods } from "@/features/categories/api";
import { dayLabel } from "@/lib/dates";
import { formatMoney, todayInSingapore } from "@/lib/format";
import { useTransactions } from "./api";
import { useExpenseSheet } from "./expense-sheet";
import { groupByDay, hasFilters, NO_FILTERS, type TransactionFilters } from "./model";
import { TransactionFiltersBar } from "./transaction-filters";
import { TransactionRow } from "./transaction-row";

export function TransactionsPage() {
  const [filters, setFilters] = useState<TransactionFilters>(NO_FILTERS);
  const onFiltersChange = useCallback((f: TransactionFilters) => setFilters(f), []);
  const list = useTransactions(filters);
  const categories = useCategories();
  const methods = usePaymentMethods();
  const sheet = useExpenseSheet();

  const categoryById = useMemo(
    () => new Map((categories.data ?? []).map((c) => [c.id, c])),
    [categories.data],
  );
  const methodById = useMemo(() => new Map((methods.data ?? []).map((m) => [m.id, m])), [methods.data]);
  const rows = useMemo(() => list.data?.pages.flatMap((p) => p.rows) ?? [], [list.data]);
  const groups = useMemo(() => groupByDay(rows), [rows]);
  const today = todayInSingapore();

  // Load the next page when the bottom of the list scrolls into view.
  const sentinel = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasNextPage) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !isFetchingNextPage) void fetchNextPage();
      },
      { rootMargin: "400px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">Transactions</h1>
      <TransactionFiltersBar
        value={filters}
        onChange={onFiltersChange}
        categories={categories.data ?? []}
        paymentMethods={methods.data ?? []}
      />

      {list.isError && (
        <p role="alert" className="text-destructive text-sm">
          Couldn&apos;t load your transactions.{" "}
          <button className="underline" onClick={() => void list.refetch()}>
            Try again
          </button>
        </p>
      )}

      {list.isPending ? (
        <div aria-busy="true" aria-label="Loading transactions" className="flex flex-col gap-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <EmptyState filtered={hasFilters(filters)} onAdd={sheet.openAdd} />
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map((g) => (
            <section key={g.date} aria-label={dayLabel(g.date, today)}>
              <div className="mb-1 flex items-baseline justify-between px-1 text-sm">
                <h2 className="font-medium">{dayLabel(g.date, today)}</h2>
                <span className="text-muted-foreground tabular-nums">{formatMoney(g.total)}</span>
              </div>
              <ul className="bg-card divide-y overflow-hidden rounded-lg border">
                {g.transactions.map((t) => (
                  <TransactionRow
                    key={t.id}
                    transaction={t}
                    category={categoryById.get(t.category_id)}
                    paymentMethod={t.payment_method_id ? methodById.get(t.payment_method_id) : undefined}
                    onEdit={() => sheet.openEdit(t)}
                    onDelete={() => sheet.requestDelete(t)}
                  />
                ))}
              </ul>
            </section>
          ))}
          <div ref={sentinel} />
          {isFetchingNextPage && (
            <p className="text-muted-foreground flex items-center justify-center gap-2 py-2 text-sm">
              <Loader2 aria-hidden className="size-4 animate-spin" /> Loading more…
            </p>
          )}
          {!hasNextPage && rows.length > 10 && (
            <p className="text-muted-foreground py-2 text-center text-sm">That&apos;s everything.</p>
          )}
          <p className="text-muted-foreground text-center text-xs">
            Tip: swipe left or press and hold to delete.
          </p>
        </div>
      )}
    </div>
  );
}

function EmptyState({ filtered, onAdd }: { filtered: boolean; onAdd: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-10 text-center">
      <Receipt aria-hidden className="text-muted-foreground size-8" />
      {filtered ? (
        <p className="text-muted-foreground text-sm">No expenses match these filters.</p>
      ) : (
        <>
          <p className="font-medium">No expenses yet</p>
          <p className="text-muted-foreground text-sm">
            Tap + to log your first one. It takes about 5 seconds.
          </p>
          <Button onClick={onAdd}>Add an expense</Button>
        </>
      )}
    </div>
  );
}
