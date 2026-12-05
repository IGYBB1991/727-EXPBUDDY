import { CalendarClock, Pause, Play, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useCategories, usePaymentMethods, type Category } from "@/features/categories/api";
import { CategoryBadge } from "@/features/categories/manage-categories";
import { formatDate, formatMoney, todayInSingapore } from "@/lib/format";
import { parseAmountInput } from "@/lib/money";
import { describeSchedule } from "../../../supabase/functions/_shared/schedule";
import {
  useDeleteRule,
  useLastPosted,
  useRecurringRules,
  useSaveRule,
  useSetPaused,
  type LastPosted,
  type RecurringRule,
} from "./api";
import { DueReminder, ruleName } from "./due-reminder";
import { fromFrequency, ruleState, toFrequency, type RuleState } from "./model";
import { RuleForm, type RuleValues } from "./rule-form";

type Editing = RecurringRule | "new" | null;

export function RecurringPage() {
  const today = todayInSingapore();
  const rules = useRecurringRules();
  const lastPosted = useLastPosted();
  const categories = useCategories();
  const methods = usePaymentMethods();
  const save = useSaveRule();
  const setPaused = useSetPaused();
  const remove = useDeleteRule();
  const toast = useToast();
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<RecurringRule | null>(null);

  const all = rules.data ?? [];
  const categoryOf = (r: RecurringRule) => categories.data?.find((c) => c.id === r.category_id);
  const byState = (s: RuleState) => all.filter((r) => ruleState(r, today) === s);
  const waiting = byState("due").filter((r) => r.mode === "remind");
  const active = all.filter((r) => ["due", "upcoming"].includes(ruleState(r, today)));
  const paused = byState("paused");
  const ended = byState("ended");

  const current = editing === "new" ? null : editing;

  async function submit(values: RuleValues) {
    const cents = parseAmountInput(values.amount)!;
    const freq = toFrequency(values.repeat, Number(values.customN), values.customUnit);
    try {
      const result = await save.mutateAsync({
        id: current?.id ?? null,
        input: {
          amount: cents / 100,
          note: values.note.trim() || null,
          category_id: values.categoryId,
          payment_method_id: values.paymentMethodId || null,
          ...freq,
          start_date: values.startDate,
          end_date: values.endDate || null,
          mode: values.mode,
        },
      });
      const name = ruleName(
        result.rule,
        categories.data?.find((c) => c.id === result.rule.category_id),
      );
      toast({
        message: result.postedToday
          ? `${name} saved, and today's ${formatMoney(result.rule.amount)} was added`
          : `${name} saved`,
      });
      setEditing(null);
    } catch {
      toast({ message: "Couldn't save it. Please try again.", tone: "error" });
    }
  }

  function togglePause(rule: RecurringRule) {
    const pausing = !rule.paused;
    setPaused.mutate(
      { rule, paused: pausing },
      {
        onError: () => toast({ message: "Couldn't update it. Please try again.", tone: "error" }),
      },
    );
    toast({
      message: pausing
        ? `${ruleName(rule, categoryOf(rule))} paused`
        : `${ruleName(rule, categoryOf(rule))} resumed from today`,
    });
    setEditing(null);
  }

  function confirmDelete(rule: RecurringRule) {
    remove.mutate(rule, {
      onSuccess: () => toast({ message: `${ruleName(rule, categoryOf(rule))} deleted` }),
      onError: () => toast({ message: "Couldn't delete it. Please try again.", tone: "error" }),
    });
    setDeleting(null);
    setEditing(null);
  }

  const activeCategories = (categories.data ?? []).filter(
    (c) => !c.archived || (current && c.id === current.category_id),
  );
  const activeMethods = (methods.data ?? []).filter(
    (m) => !m.archived || (current && m.id === current.payment_method_id),
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Recurring</h1>
        <Button onClick={() => setEditing("new")}>
          <Plus aria-hidden /> Add recurring
        </Button>
      </div>

      {rules.isError ? (
        <p role="alert" className="text-destructive text-sm">
          Couldn't load recurring expenses. Check your connection and try again.
        </p>
      ) : rules.isPending ? (
        <div aria-busy="true" className="flex flex-col gap-2">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : all.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-12 text-center">
          <CalendarClock aria-hidden className="text-muted-foreground size-8" />
          <p className="font-medium">No recurring expenses yet</p>
          <p className="text-muted-foreground max-w-xs text-sm">
            Add rent, subscriptions or bills once. ExpBuddy adds them on the day, or reminds you, so you never
            have to type them again.
          </p>
          <Button onClick={() => setEditing("new")}>
            <Plus aria-hidden /> Add your first one
          </Button>
        </div>
      ) : (
        <>
          {waiting.length > 0 && (
            <section aria-labelledby="waiting" className="flex flex-col gap-2">
              <h2 id="waiting" className="text-muted-foreground text-sm font-medium">
                Waiting for you
              </h2>
              <ul className="bg-card divide-y rounded-lg border">
                {waiting.map((r) => (
                  <li key={r.id}>
                    <DueReminder rule={r} category={categoryOf(r)} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <RuleList
            title="Active"
            rules={active}
            categoryOf={categoryOf}
            lastPosted={lastPosted.data}
            today={today}
            onPick={setEditing}
          />
          <RuleList
            title="Paused"
            rules={paused}
            categoryOf={categoryOf}
            lastPosted={lastPosted.data}
            today={today}
            onPick={setEditing}
          />
          <RuleList
            title="Ended"
            rules={ended}
            categoryOf={categoryOf}
            lastPosted={lastPosted.data}
            today={today}
            onPick={setEditing}
          />
        </>
      )}

      <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        {editing !== null && (
          <SheetContent title={current ? "Edit recurring expense" : "New recurring expense"}>
            <RuleForm
              key={current?.id ?? "new"}
              categories={activeCategories}
              paymentMethods={activeMethods}
              today={today}
              lastPosted={current ? (lastPosted.data?.get(current.id)?.last ?? null) : null}
              submitLabel={current ? "Save changes" : "Add recurring"}
              defaultValues={valuesFor(current, today)}
              onSubmit={submit}
              extra={
                current && (
                  <>
                    <p className="text-muted-foreground text-center text-xs">
                      Changes only affect future expenses. Ones already added stay as they are.
                    </p>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="flex-1"
                        onClick={() => togglePause(current)}
                      >
                        {current.paused ? <Play aria-hidden /> : <Pause aria-hidden />}
                        {current.paused ? "Resume" : "Pause"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="text-destructive flex-1"
                        onClick={() => setDeleting(current)}
                      >
                        <Trash2 aria-hidden /> Delete
                      </Button>
                    </div>
                  </>
                )
              }
            />
          </SheetContent>
        )}
      </Sheet>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${deleting ? ruleName(deleting, categoryOf(deleting)) : ""}?`}
        description="It won't add any more expenses. Expenses it already added are kept."
        confirmLabel="Delete"
        onConfirm={() => deleting && confirmDelete(deleting)}
      />
    </div>
  );
}

function valuesFor(rule: RecurringRule | null, today: string): RuleValues {
  if (!rule) {
    return {
      amount: "",
      note: "",
      categoryId: "",
      paymentMethodId: "",
      repeat: "month",
      customN: "2",
      customUnit: "month",
      startDate: today,
      endDate: "",
      mode: "auto",
    };
  }
  const f = fromFrequency(rule.frequency, rule.interval_n);
  return {
    amount: Number(rule.amount).toFixed(2),
    note: rule.note ?? "",
    categoryId: rule.category_id,
    paymentMethodId: rule.payment_method_id ?? "",
    repeat: f.repeat,
    customN: String(f.repeat === "custom" ? f.n : 2),
    customUnit: f.unit,
    startDate: rule.start_date,
    endDate: rule.end_date ?? "",
    mode: rule.mode === "remind" ? "remind" : "auto",
  };
}

function RuleList({
  title,
  rules,
  categoryOf,
  lastPosted,
  today,
  onPick,
}: {
  title: string;
  rules: RecurringRule[];
  categoryOf: (r: RecurringRule) => Category | undefined;
  lastPosted: LastPosted | undefined;
  today: string;
  onPick: (r: RecurringRule) => void;
}) {
  if (rules.length === 0) return null;
  return (
    <section aria-labelledby={`rules-${title}`} className="flex flex-col gap-2">
      <h2 id={`rules-${title}`} className="text-muted-foreground text-sm font-medium">
        {title}
      </h2>
      <ul className="bg-card divide-y rounded-lg border">
        {rules.map((r) => {
          const category = categoryOf(r);
          const state = ruleState(r, today);
          const last = lastPosted?.get(r.id);
          const when =
            state === "paused"
              ? "Paused"
              : state === "ended"
                ? "Ended"
                : r.next_run_date <= today
                  ? `Due ${r.next_run_date < today ? formatDate(r.next_run_date) : "today"}`
                  : `Next ${formatDate(r.next_run_date)}`;
          return (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => onPick(r)}
                className="hover:bg-muted/50 focus-visible:ring-ring/50 flex min-h-14 w-full items-center gap-3 px-3 py-3 text-left focus-visible:ring-[3px] focus-visible:outline-none focus-visible:ring-inset"
              >
                {category && <CategoryBadge category={category} />}
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate font-medium">{ruleName(r, category)}</span>
                    <span className="shrink-0 tabular-nums">{formatMoney(r.amount)}</span>
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {describeSchedule({ frequency: r.frequency as "month", interval_n: r.interval_n })} ·{" "}
                    {when} · {r.mode === "remind" ? "reminder" : "added automatically"}
                  </span>
                  {last && (
                    <span className="text-muted-foreground text-xs">
                      Last added {formatDate(last.last)} ({last.count} so far)
                    </span>
                  )}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
