import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Category } from "@/features/categories/api";
import { readPref, writePref } from "@/lib/local-pref";
import { parseAmountInput } from "@/lib/money";
import type { BudgetChange } from "./api";
import { cents } from "./budget-meter";

const PREF = "starter-budgets";

/** True once the person has set up or skipped starter budgets on this device. */
export function starterBudgetsDismissed() {
  return readPref(PREF) === "done";
}
export function dismissStarterBudgets() {
  writePref(PREF, "done");
}

const schema = z.object({
  amounts: z.record(
    z.string(),
    z.string().refine((v) => v.trim() === "" || parseAmountInput(v) !== null, "Enter an amount, like 400"),
  ),
});
type Values = z.infer<typeof schema>;

/**
 * First-time setup: a limit box for each category, most-used first, with
 * last month's spending as a hint. Empty boxes get no budget.
 */
export function StarterBudgetsForm({
  categories,
  lastMonthSpent,
  month,
  onSubmit,
  onSkip,
}: {
  categories: Category[];
  /** cents per category id */
  lastMonthSpent: (categoryId: string) => number;
  month: string;
  onSubmit: (changes: BudgetChange[]) => void;
  onSkip: () => void;
}) {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { amounts: Object.fromEntries(categories.map((c) => [c.id, ""])) },
  });
  const errors = form.formState.errors.amounts;

  function submit(values: Values) {
    const changes = Object.entries(values.amounts)
      .map(([category_id, text]) => ({ category_id, cents: text.trim() ? (parseAmountInput(text) ?? 0) : 0 }))
      .filter((c) => c.cents > 0)
      .map((c): BudgetChange => ({
        category_id: c.category_id,
        amount: c.cents / 100,
        rollover: false,
        effective_from: month,
      }));
    onSubmit(changes);
  }

  return (
    <form onSubmit={form.handleSubmit(submit)} className="flex flex-col gap-4" noValidate>
      <p className="text-muted-foreground text-sm">
        Fill in the ones you want to keep an eye on and leave the rest empty. You can change them any time.
      </p>
      <ul className="flex flex-col gap-2">
        {categories.map((c) => {
          const error = errors?.[c.id]?.message;
          const last = lastMonthSpent(c.id);
          const id = `starter-${c.id}`;
          return (
            <li key={c.id} className="flex flex-col gap-1">
              <div className="flex items-center gap-3">
                <label htmlFor={id} className="flex min-w-0 flex-1 flex-col text-sm">
                  <span className="truncate font-medium">
                    <span aria-hidden className="mr-1.5">
                      {c.icon}
                    </span>
                    {c.name}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {last > 0 ? `Last month ${cents(last)}` : "Nothing last month"}
                  </span>
                </label>
                <div className="relative w-32">
                  <span
                    aria-hidden
                    className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm"
                  >
                    S$
                  </span>
                  <Input
                    id={id}
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="No limit"
                    className="pl-9 text-right tabular-nums"
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `${id}-error` : undefined}
                    {...form.register(`amounts.${c.id}`)}
                  />
                </div>
              </div>
              {error && (
                <p id={`${id}-error`} className="text-destructive text-right text-sm">
                  {error}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <div className="bg-card sticky bottom-0 flex flex-col gap-2 pt-2">
        <Button type="submit" size="lg">
          Save budgets
        </Button>
        <Button type="button" variant="ghost" onClick={onSkip}>
          Skip for now
        </Button>
      </div>
    </form>
  );
}
