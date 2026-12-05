import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { monthLabel } from "@/lib/dates";
import { parseAmountInput } from "@/lib/money";

const schema = z.object({
  amount: z
    .string()
    .refine((v) => v.trim() === "" || parseAmountInput(v) !== null, "Enter an amount, like 400"),
  rollover: z.boolean(),
});
export type BudgetValues = z.infer<typeof schema>;

/** Amount in dollars from the form; 0 when the box is empty (no budget). */
export function budgetAmount(values: BudgetValues): number {
  const cents = values.amount.trim() === "" ? 0 : (parseAmountInput(values.amount) ?? 0);
  return cents / 100;
}

export function BudgetForm({
  month,
  defaultValues,
  hasBudget,
  onSubmit,
  onRemove,
}: {
  month: string;
  defaultValues: BudgetValues;
  hasBudget: boolean;
  onSubmit: (values: BudgetValues) => void;
  onRemove: () => void;
}) {
  const form = useForm<BudgetValues>({ resolver: zodResolver(schema), defaultValues });
  const { errors } = form.formState;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
      <div className="flex flex-col gap-2">
        <Label htmlFor="budget-amount">Monthly limit</Label>
        <div className="relative">
          <span
            aria-hidden
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xl"
          >
            S$
          </span>
          <Input
            id="budget-amount"
            inputMode="decimal"
            autoComplete="off"
            autoFocus
            placeholder="0.00"
            className="h-14 pl-11 text-2xl font-semibold tabular-nums"
            aria-invalid={errors.amount ? true : undefined}
            aria-describedby={errors.amount ? "budget-amount-error budget-from" : "budget-from"}
            {...form.register("amount")}
          />
        </div>
        {errors.amount && (
          <p id="budget-amount-error" className="text-destructive text-sm">
            {errors.amount.message}
          </p>
        )}
        <p id="budget-from" className="text-muted-foreground text-sm">
          Applies from {monthLabel(month)} onwards. Earlier months keep their budget.
        </p>
      </div>

      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <Label htmlFor="budget-rollover">Roll over</Label>
          <p id="budget-rollover-help" className="text-muted-foreground text-sm">
            Add what's left (or take off what went over) to next month.
          </p>
        </div>
        <Controller
          control={form.control}
          name="rollover"
          render={({ field }) => (
            <Switch
              id="budget-rollover"
              aria-describedby="budget-rollover-help"
              checked={field.value}
              onCheckedChange={field.onChange}
              className="-mt-2"
            />
          )}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Button type="submit" size="lg">
          Save budget
        </Button>
        {hasBudget && (
          <Button type="button" variant="ghost" onClick={onRemove}>
            Remove budget from {monthLabel(month)}
          </Button>
        )}
      </div>
    </form>
  );
}
