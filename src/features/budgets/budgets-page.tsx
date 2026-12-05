import { ChevronLeft, ChevronRight, PiggyBank, Plus } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useCategories } from "@/features/categories/api";
import { CategoryBadge } from "@/features/categories/manage-categories";
import { useCategoryUsage } from "@/features/transactions/api";
import { mostUsedFirst } from "@/features/transactions/model";
import { monthLabel, monthStart } from "@/lib/dates";
import { todayInSingapore } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useMonthSpend, useSetBudgets, type BudgetChange } from "./api";
import { addMonths } from "./budget-math";
import { BudgetBar, cents, remainingText, StateLabel } from "./budget-meter";
import { BudgetForm, budgetAmount, type BudgetValues } from "./budget-form";
import { StarterBudgetsForm, dismissStarterBudgets, starterBudgetsDismissed } from "./starter-budgets";
import { spendLookup, type BudgetLine, type BudgetSummary } from "./summary";
import { useBudgetSummary } from "./use-budget-summary";

const MONTHS_AHEAD = 12;

export function BudgetsPage() {
  const today = todayInSingapore();
  const thisMonth = monthStart(today);
  const [month, setMonth] = useState(thisMonth);
  const { summary, budgets, isPending, isError } = useBudgetSummary(month, today);
  const setBudgets = useSetBudgets();
  const toast = useToast();
  const [editing, setEditing] = useState<BudgetLine | null>(null);
  const [starterOpen, setStarterOpen] = useState(false);
  const [starterDismissed, setStarterDismissed] = useState(starterBudgetsDismissed);

  const isPast = month < thisMonth;
  const save = (changes: BudgetChange[], message: string) =>
    setBudgets.mutate(changes, {
      onSuccess: () => toast({ message }),
      onError: () => toast({ message: "Couldn't save the budget. Please try again.", tone: "error" }),
    });

  function saveEdit(values: BudgetValues) {
    if (!editing) return;
    const amount = budgetAmount(values);
    save(
      [
        {
          category_id: editing.category.id,
          amount,
          rollover: amount > 0 && values.rollover,
          effective_from: month,
        },
      ],
      amount > 0 ? `${editing.category.name} budget saved` : `${editing.category.name} budget removed`,
    );
    setEditing(null);
  }

  function removeEdit() {
    if (!editing) return;
    save(
      [{ category_id: editing.category.id, amount: 0, rollover: false, effective_from: month }],
      `${editing.category.name} budget removed from ${monthLabel(month)}`,
    );
    setEditing(null);
  }

  const showStarter = !starterDismissed && budgets?.length === 0 && !isPast;
  const skipStarter = () => {
    dismissStarterBudgets();
    setStarterDismissed(true);
    setStarterOpen(false);
  };

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">Budgets</h1>

      <div className="flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Previous month"
          onClick={() => setMonth(addMonths(month, -1))}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <p className="text-center font-medium" aria-live="polite">
          {monthLabel(month)}
          {month !== thisMonth && (
            <button
              type="button"
              className="text-primary ml-2 inline-flex min-h-11 items-center text-sm hover:underline"
              onClick={() => setMonth(thisMonth)}
            >
              Back to this month
            </button>
          )}
        </p>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Next month"
          disabled={month >= addMonths(thisMonth, MONTHS_AHEAD)}
          onClick={() => setMonth(addMonths(month, 1))}
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>

      {isError ? (
        <p role="alert" className="text-destructive text-sm">
          Couldn't load your budgets. Check your connection and try again.
        </p>
      ) : isPending || !summary ? (
        <div aria-busy="true" className="flex flex-col gap-3">
          <Skeleton className="h-32" />
          <Skeleton className="h-64" />
        </div>
      ) : (
        <>
          {showStarter && (
            <Card>
              <CardHeader>
                <div className="bg-primary/10 text-primary mb-1 flex size-10 items-center justify-center rounded-full">
                  <PiggyBank aria-hidden className="size-5" />
                </div>
                <CardTitle>Set a few starter budgets</CardTitle>
                <CardDescription>
                  Pick a monthly limit for the categories you care about. You'll see how much is left and how
                  much you can spend per day.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Button onClick={() => setStarterOpen(true)}>Set up budgets</Button>
                <Button variant="ghost" onClick={skipStarter}>
                  Not now
                </Button>
              </CardContent>
            </Card>
          )}

          <TotalCard summary={summary} />

          <BudgetList
            title="With a budget"
            lines={summary.lines.filter((l) => l.status)}
            empty={
              isPast
                ? "No budgets were set for this month."
                : "No budgets yet. Tap a category below to give it a monthly limit."
            }
            onPick={isPast ? undefined : setEditing}
          />
          <BudgetList
            title="No budget"
            lines={summary.lines.filter((l) => !l.status)}
            onPick={isPast ? undefined : setEditing}
          />
          {isPast && (
            <p className="text-muted-foreground text-sm">
              Past months are shown as they were and can't be changed.
            </p>
          )}
        </>
      )}

      <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        {editing && (
          <SheetContent title={`${editing.category.icon} ${editing.category.name} budget`}>
            <BudgetForm
              key={editing.category.id}
              month={month}
              hasBudget={editing.limit !== null}
              defaultValues={{
                amount: editing.limit !== null ? (editing.limit / 100).toFixed(2) : "",
                rollover: editing.row?.rollover ?? false,
              }}
              onSubmit={saveEdit}
              onRemove={removeEdit}
            />
          </SheetContent>
        )}
      </Sheet>

      <Sheet open={starterOpen} onOpenChange={setStarterOpen}>
        {starterOpen && (
          <StarterSheet
            month={thisMonth}
            onSave={(c) => {
              if (c.length) save(c, `${c.length} budget${c.length === 1 ? "" : "s"} saved`);
              skipStarter();
            }}
            onSkip={skipStarter}
          />
        )}
      </Sheet>
    </div>
  );
}

function StarterSheet({
  month,
  onSave,
  onSkip,
}: {
  month: string;
  onSave: (changes: BudgetChange[]) => void;
  onSkip: () => void;
}) {
  const categories = useCategories();
  const usage = useCategoryUsage();
  const spend = useMonthSpend(month);
  const active = (categories.data ?? []).filter((c) => !c.archived);
  const ordered = mostUsedFirst(active, usage.data ?? [], active.length);
  const lookup = spendLookup(spend.data ?? []);
  const lastMonth = addMonths(month, -1);
  return (
    <SheetContent title="Starter budgets" className="sm:max-w-lg">
      {categories.isPending ? (
        <Skeleton className="h-64" />
      ) : (
        <StarterBudgetsForm
          categories={ordered}
          lastMonthSpent={(id) => lookup(id, lastMonth)}
          month={month}
          onSubmit={onSave}
          onSkip={onSkip}
        />
      )}
    </SheetContent>
  );
}

function TotalCard({ summary }: { summary: BudgetSummary }) {
  const { status, totalSpent, budgetedSpent, totalAvailable, unbudgetedSpent, daysLeft } = summary;
  return (
    <Card>
      <CardHeader>
        <CardDescription>
          {status ? "Spent against budgets" : "Spent"} in {monthLabel(summary.month)}
        </CardDescription>
        <p className="text-3xl font-semibold tracking-tight tabular-nums">
          {cents(status ? budgetedSpent : totalSpent)}
          {status && (
            <span className="text-muted-foreground text-base font-normal"> of {cents(totalAvailable)}</span>
          )}
        </p>
      </CardHeader>
      {status ? (
        <CardContent className="flex flex-col gap-2">
          <BudgetBar status={status} label="All budgets" />
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
            <StateLabel state={status.state} />
            <span className="tabular-nums">{remainingText(status.remaining)}</span>
          </div>
          {status.dailyAllowance !== null && daysLeft !== null && status.remaining > 0 && (
            <p className="text-muted-foreground text-sm">
              {cents(status.dailyAllowance)} a day for the {daysLeft} day{daysLeft === 1 ? "" : "s"} left
            </p>
          )}
          {unbudgetedSpent > 0 && (
            <p className="text-muted-foreground text-sm">
              Plus {cents(unbudgetedSpent)} in categories without a budget ({cents(totalSpent)} in all).
            </p>
          )}
        </CardContent>
      ) : (
        <CardContent>
          <p className="text-muted-foreground text-sm">Set a budget below to track what's left.</p>
        </CardContent>
      )}
    </Card>
  );
}

function BudgetList({
  title,
  lines,
  empty,
  onPick,
}: {
  title: string;
  lines: BudgetLine[];
  empty?: string;
  onPick?: (line: BudgetLine) => void;
}) {
  if (lines.length === 0 && !empty) return null;
  return (
    <section aria-labelledby={`list-${title}`} className="flex flex-col gap-2">
      <h2 id={`list-${title}`} className="text-muted-foreground text-sm font-medium">
        {title}
      </h2>
      {lines.length === 0 ? (
        <p className="text-muted-foreground rounded-lg border border-dashed p-4 text-sm">{empty}</p>
      ) : (
        <ul className="bg-card divide-y rounded-lg border">
          {lines.map((line) => (
            <li key={line.category.id}>
              <BudgetRowView line={line} onPick={onPick} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function BudgetRowView({ line, onPick }: { line: BudgetLine; onPick?: (line: BudgetLine) => void }) {
  const { category, status, spent, carry } = line;
  const body = (
    <>
      <CategoryBadge category={category} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className="truncate font-medium">
            {category.name}
            {category.archived && <span className="text-muted-foreground font-normal"> (archived)</span>}
          </span>
          <span className="shrink-0 tabular-nums">
            {cents(spent)}
            {status && <span className="text-muted-foreground"> of {cents(status.available)}</span>}
          </span>
        </div>
        {status ? (
          <>
            <BudgetBar status={status} label={`${category.name} budget`} />
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-xs">
              <StateLabel state={status.state} />
              <span className="text-muted-foreground tabular-nums">
                {remainingText(status.remaining)}
                {status.dailyAllowance !== null &&
                  status.remaining > 0 &&
                  ` · ${cents(status.dailyAllowance)}/day`}
              </span>
            </div>
            {carry !== 0 && (
              <p className="text-muted-foreground text-xs">
                {carry > 0
                  ? `Includes ${cents(carry)} rolled over`
                  : `${cents(-carry)} overspend carried from last month`}
              </p>
            )}
          </>
        ) : (
          onPick && (
            <span className="text-primary inline-flex items-center gap-1 text-xs font-medium">
              <Plus aria-hidden className="size-3.5" /> Set a budget
            </span>
          )
        )}
      </div>
    </>
  );
  const classes = "flex w-full items-center gap-3 px-3 py-3 text-left";
  if (!onPick) return <div className={classes}>{body}</div>;
  return (
    <button
      type="button"
      onClick={() => onPick(line)}
      className={cn(
        classes,
        "hover:bg-muted/50 focus-visible:ring-ring/50 min-h-14 focus-visible:ring-[3px] focus-visible:outline-none focus-visible:ring-inset",
      )}
    >
      {body}
    </button>
  );
}
