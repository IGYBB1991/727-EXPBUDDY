import { CalendarClock, ChevronRight, PiggyBank, TrendingDown, TrendingUp } from "lucide-react";
import { lazy, Suspense, useMemo, useState } from "react";

import { Link } from "@/app/router";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useSpendBetween } from "@/features/budgets/api";
import { compareWithLastMonth, monthToDateRanges } from "@/features/budgets/budget-math";
import { BudgetBar, cents, StateLabel } from "@/features/budgets/budget-meter";
import { useBudgetSummary } from "@/features/budgets/use-budget-summary";
import { dismissStarterBudgets, starterBudgetsDismissed } from "@/features/budgets/starter-budgets";
import type { BudgetSummary } from "@/features/budgets/summary";
import { useCategories, usePaymentMethods } from "@/features/categories/api";
import { CategoryBadge } from "@/features/categories/manage-categories";
import { useUpcomingRecurring } from "@/features/recurring/api";
import { DueReminder, ruleName } from "@/features/recurring/due-reminder";
import { useTransactions } from "@/features/transactions/api";
import { useExpenseSheet } from "@/features/transactions/expense-sheet";
import { NO_FILTERS } from "@/features/transactions/model";
import { TransactionRow } from "@/features/transactions/transaction-row";
import { addDays, monthLabel, monthStart } from "@/lib/dates";
import { formatDate, formatMoney, todayInSingapore } from "@/lib/format";
import { toCents } from "@/lib/money";
import { donutSlices } from "./donut-data";

// The chart library is big, so it loads separately, after the numbers.
const SpendingDonut = lazy(() => import("./spending-donut").then((m) => ({ default: m.SpendingDonut })));

export function HomePage() {
  const today = todayInSingapore();
  const month = monthStart(today);
  const { summary, budgets, isPending, isError } = useBudgetSummary(month, today);
  const [nudgeHidden, setNudgeHidden] = useState(starterBudgetsDismissed);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">Home</h1>
      {isError ? (
        <p role="alert" className="text-destructive text-sm">
          Couldn't load this month's numbers. Check your connection and try again.
        </p>
      ) : isPending || !summary ? (
        <div aria-busy="true" className="flex flex-col gap-4">
          <Skeleton className="h-44" />
          <Skeleton className="h-56" />
        </div>
      ) : (
        <>
          <HeroCard summary={summary} today={today} />
          {budgets?.length === 0 && !nudgeHidden && (
            <Card className="flex-row items-center gap-3 px-5 py-4">
              <PiggyBank aria-hidden className="text-primary size-6 shrink-0" />
              <p className="flex-1 text-sm">Set a few budgets to see what's left each day.</p>
              <Button asChild size="sm">
                <Link to="/budgets">Set up</Link>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  dismissStarterBudgets();
                  setNudgeHidden(true);
                }}
              >
                Not now
              </Button>
            </Card>
          )}
          <WhereItWent summary={summary} />
        </>
      )}
      <UpcomingRecurring today={today} />
      <Latest month={month} />
    </div>
  );
}

function HeroCard({ summary, today }: { summary: BudgetSummary; today: string }) {
  const { status, totalSpent, budgetedSpent, totalAvailable, unbudgetedSpent, daysLeft } = summary;
  return (
    <Card>
      <CardHeader>
        <CardDescription>Spent in {monthLabel(summary.month)}</CardDescription>
        <p className="text-4xl font-semibold tracking-tight tabular-nums">{cents(totalSpent)}</p>
        {status && (
          <p className="text-muted-foreground text-sm tabular-nums">
            {unbudgetedSpent > 0
              ? `${cents(budgetedSpent)} of ${cents(totalAvailable)} budget used, plus ${cents(unbudgetedSpent)} outside budgets`
              : `of ${cents(totalAvailable)} budget`}
          </p>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {status && (
          <>
            <BudgetBar status={status} label="All budgets" />
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">{status.remaining < 0 ? "Over by" : "Remaining"}</dt>
                <dd className="font-semibold tabular-nums">{cents(Math.abs(status.remaining))}</dd>
                <dd>
                  <StateLabel state={status.state} />
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Days left</dt>
                <dd className="font-semibold tabular-nums">{daysLeft}</dd>
                {status.dailyAllowance !== null && status.remaining > 0 && (
                  <dd className="text-muted-foreground text-xs tabular-nums">
                    {cents(status.dailyAllowance)} a day
                  </dd>
                )}
              </div>
            </dl>
          </>
        )}
        {!status && daysLeft !== null && (
          <p className="text-muted-foreground text-sm">
            {daysLeft} day{daysLeft === 1 ? "" : "s"} left this month.
          </p>
        )}
        <MonthComparison today={today} />
      </CardContent>
    </Card>
  );
}

function MonthComparison({ today }: { today: string }) {
  const ranges = monthToDateRanges(today);
  const current = useSpendBetween(ranges.current.from, ranges.current.to);
  const previous = useSpendBetween(ranges.previous.from, ranges.previous.to);
  if (current.data === undefined || previous.data === undefined) {
    return current.isError || previous.isError ? null : <Skeleton className="h-5 w-56" />;
  }
  const currentCents = toCents(current.data);
  const previousCents = toCents(previous.data);
  const text = compareWithLastMonth(currentCents, previousCents);
  if (!text) return null;
  const Icon = currentCents <= previousCents ? TrendingDown : TrendingUp;
  return (
    <p className="flex items-center gap-1.5 text-sm">
      <Icon aria-hidden className="text-muted-foreground size-4" />
      {text}
    </p>
  );
}

function WhereItWent({ summary }: { summary: BudgetSummary }) {
  const slices = useMemo(() => donutSlices(summary.lines), [summary.lines]);
  const sheet = useExpenseSheet();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Where it went</CardTitle>
      </CardHeader>
      <CardContent>
        {slices.length === 0 ? (
          <div className="flex flex-col items-start gap-3">
            <p className="text-muted-foreground text-sm">
              Nothing spent this month yet. Each expense you add shows up here by category.
            </p>
            <Button onClick={sheet.openAdd}>Add an expense</Button>
          </div>
        ) : (
          <Suspense fallback={<Skeleton className="h-44" />}>
            <SpendingDonut slices={slices} total={summary.totalSpent} />
          </Suspense>
        )}
      </CardContent>
    </Card>
  );
}

function UpcomingRecurring({ today }: { today: string }) {
  const upcoming = useUpcomingRecurring(today);
  const categories = useCategories();
  return (
    <Card className="pb-2">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Due in the next 7 days</CardTitle>
        <Button asChild variant="link" className="px-0">
          <Link to="/recurring">
            Recurring <ChevronRight aria-hidden />
          </Link>
        </Button>
      </CardHeader>
      {upcoming.isPending ? (
        <CardContent className="pb-3">
          <Skeleton className="h-12" />
        </CardContent>
      ) : upcoming.isError ? (
        <CardContent className="pb-3">
          <p className="text-destructive text-sm">Couldn't load recurring expenses.</p>
        </CardContent>
      ) : upcoming.data.length === 0 ? (
        <CardContent className="flex items-start gap-3 pb-3">
          <CalendarClock aria-hidden className="text-muted-foreground mt-0.5 size-5 shrink-0" />
          <p className="text-muted-foreground text-sm">
            Nothing due this week. Rent, subscriptions and bills you set up as recurring will show here before
            they come round.
          </p>
        </CardContent>
      ) : (
        <ul className="divide-y border-t">
          {upcoming.data.map((r) => {
            const category = categories.data?.find((c) => c.id === r.category_id);
            if (r.mode === "remind" && r.next_run_date <= today) {
              return (
                <li key={r.id}>
                  <DueReminder rule={r} category={category} />
                </li>
              );
            }
            return (
              <li key={r.id} className="flex items-center gap-3 px-5 py-3">
                {category && <CategoryBadge category={category} />}
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium">{ruleName(r, category)}</span>
                  <span className="text-muted-foreground text-xs">
                    {dueLabel(r.next_run_date, today)}
                    {r.mode === "remind" ? " · reminder" : " · added automatically"}
                  </span>
                </div>
                <span className="text-sm tabular-nums">{formatMoney(r.amount)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function Latest({ month }: { month: string }) {
  const filters = useMemo(() => ({ ...NO_FILTERS, from: month }), [month]);
  const list = useTransactions(filters);
  const categories = useCategories();
  const methods = usePaymentMethods();
  const sheet = useExpenseSheet();
  const rows = list.data?.pages.flatMap((p) => p.rows) ?? [];
  if (!list.isPending && rows.length === 0) return null;
  return (
    <Card className="pb-2">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Latest</CardTitle>
        <Button asChild variant="link" className="px-0">
          <Link to="/transactions">
            See all <ChevronRight aria-hidden />
          </Link>
        </Button>
      </CardHeader>
      {list.isPending ? (
        <CardContent>
          <Skeleton className="h-28" />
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
  );
}

function dueLabel(date: string, today: string) {
  if (date < today) return "Overdue";
  if (date === today) return "Due today";
  if (date === addDays(today, 1)) return "Due tomorrow";
  return `Due ${formatDate(date)}`;
}
