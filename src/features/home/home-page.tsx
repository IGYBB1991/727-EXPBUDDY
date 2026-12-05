import { ChevronRight } from "lucide-react";
import { useMemo } from "react";

import { Link } from "@/app/router";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCategories, usePaymentMethods } from "@/features/categories/api";
import { useTransactions } from "@/features/transactions/api";
import { useExpenseSheet } from "@/features/transactions/expense-sheet";
import { NO_FILTERS } from "@/features/transactions/model";
import { TransactionRow } from "@/features/transactions/transaction-row";
import { monthStart } from "@/lib/dates";
import { formatMoney, todayInSingapore } from "@/lib/format";
import { sumAmounts } from "@/lib/money";

// Phase 2 home: this month's total and the latest expenses. The full
// dashboard (budgets, chart, comparison) replaces this in Phase 3.
export function HomePage() {
  const today = todayInSingapore();
  const filters = useMemo(() => ({ ...NO_FILTERS, from: monthStart(today) }), [today]);
  const month = useTransactions(filters);
  const categories = useCategories();
  const methods = usePaymentMethods();
  const sheet = useExpenseSheet();

  const rows = month.data?.pages.flatMap((p) => p.rows) ?? [];
  const total = sumAmounts(rows.map((t) => t.amount));
  const monthName = new Intl.DateTimeFormat("en-SG", { month: "long", timeZone: "Asia/Singapore" }).format(
    new Date(),
  );

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">Home</h1>
      <Card>
        <CardHeader>
          <CardDescription>Spent in {monthName} so far</CardDescription>
          {month.isPending ? (
            <Skeleton className="h-10 w-40" />
          ) : (
            <p className="text-4xl font-semibold tracking-tight tabular-nums">
              {formatMoney(total)}
              {month.hasNextPage && "+"}
            </p>
          )}
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-sm">Budgets and charts arrive in the next phase.</p>
        </CardContent>
      </Card>

      <Card className="pb-2">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Latest</CardTitle>
          <Button asChild variant="link" className="px-0">
            <Link to="/transactions">
              See all <ChevronRight aria-hidden />
            </Link>
          </Button>
        </CardHeader>
        {month.isPending ? (
          <CardContent>
            <Skeleton className="h-28" />
          </CardContent>
        ) : rows.length === 0 ? (
          <CardContent className="flex flex-col items-start gap-3 pb-3">
            <p className="text-muted-foreground text-sm">No expenses this month yet. Tap + to add one.</p>
            <Button onClick={sheet.openAdd}>Add an expense</Button>
          </CardContent>
        ) : (
          <ul className="divide-y border-t">
            {rows.slice(0, 5).map((t) => (
              <TransactionRow
                key={t.id}
                transaction={t}
                category={categories.data?.find((c) => c.id === t.category_id)}
                paymentMethod={methods.data?.find((m) => m.id === t.payment_method_id)}
                onEdit={() => sheet.openEdit(t)}
                onDelete={() => sheet.requestDelete(t)}
              />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
