import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Category } from "@/features/categories/api";
import type { PaymentMethod } from "@/features/categories/api";
import { parseAmountInput } from "@/lib/money";
import { cn } from "@/lib/utils";

const schema = z.object({
  amount: z.string().refine((v) => parseAmountInput(v) !== null, "Enter an amount, like 12.50"),
  categoryId: z.string().min(1, "Pick a category"),
  txnDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  paymentMethodId: z.string().nullable(),
  note: z.string().trim().max(200, "Keep the note under 200 characters"),
});

export type ExpenseValues = z.infer<typeof schema>;

const CHIPS_SHOWN = 6;

export function ExpenseForm({
  categories,
  paymentMethods,
  defaultValues,
  submitLabel,
  onSubmit,
  extraActions,
}: {
  // Already in display order (most-used first).
  categories: Category[];
  paymentMethods: PaymentMethod[];
  defaultValues: ExpenseValues;
  submitLabel: string;
  onSubmit: (values: ExpenseValues) => void | Promise<void>;
  extraActions?: React.ReactNode;
}) {
  const form = useForm<ExpenseValues>({ resolver: zodResolver(schema), defaultValues });
  const { errors, isSubmitting } = form.formState;
  const selectedCategory = useWatch({ control: form.control, name: "categoryId" });
  const selectedIndex = categories.findIndex((c) => c.id === selectedCategory);
  const [showAll, setShowAll] = useState(selectedIndex >= CHIPS_SHOWN);
  const visible = showAll ? categories : categories.slice(0, CHIPS_SHOWN);

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
      <div className="flex flex-col gap-2">
        <Label htmlFor="amount">Amount</Label>
        <div className="relative">
          <span
            aria-hidden
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-2xl"
          >
            S$
          </span>
          <Input
            id="amount"
            inputMode="decimal"
            autoComplete="off"
            autoFocus
            placeholder="0.00"
            className="h-16 pl-12 text-3xl font-semibold tabular-nums"
            aria-invalid={errors.amount ? true : undefined}
            aria-describedby={errors.amount ? "amount-error" : undefined}
            {...form.register("amount")}
          />
        </div>
        {errors.amount && (
          <p id="amount-error" className="text-destructive text-sm">
            {errors.amount.message}
          </p>
        )}
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Category</legend>
        <Controller
          control={form.control}
          name="categoryId"
          render={({ field }) => (
            <div role="radiogroup" aria-label="Category" className="flex flex-wrap gap-2">
              {visible.map((c) => {
                const checked = field.value === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    onClick={() => field.onChange(c.id)}
                    className={cn(
                      "focus-visible:ring-ring/50 flex h-11 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors focus-visible:ring-[3px] focus-visible:outline-none",
                      checked
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-card hover:bg-muted",
                    )}
                  >
                    <span aria-hidden>{c.icon}</span>
                    {c.name}
                  </button>
                );
              })}
              {categories.length > CHIPS_SHOWN && (
                <button
                  type="button"
                  onClick={() => setShowAll((s) => !s)}
                  className="text-primary hover:bg-muted h-11 rounded-full px-3 text-sm font-medium"
                >
                  {showAll ? "Fewer" : `All ${categories.length}`}
                </button>
              )}
            </div>
          )}
        />
        {errors.categoryId && <p className="text-destructive text-sm">{errors.categoryId.message}</p>}
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="txnDate">Date</Label>
          <Input id="txnDate" type="date" {...form.register("txnDate")} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="note">Note</Label>
          <Input
            id="note"
            placeholder="Optional"
            maxLength={200}
            autoComplete="off"
            {...form.register("note")}
          />
        </div>
      </div>
      {errors.note && <p className="text-destructive -mt-3 text-sm">{errors.note.message}</p>}

      {paymentMethods.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Paid with</legend>
          <Controller
            control={form.control}
            name="paymentMethodId"
            render={({ field }) => (
              <div role="radiogroup" aria-label="Paid with" className="flex flex-wrap gap-2">
                {paymentMethods.map((m) => {
                  const checked = field.value === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      role="radio"
                      aria-checked={checked}
                      // Tapping the selected one again clears it (it's optional).
                      onClick={() => field.onChange(checked ? null : m.id)}
                      className={cn(
                        "focus-visible:ring-ring/50 h-11 rounded-full border px-3 text-sm transition-colors focus-visible:ring-[3px] focus-visible:outline-none",
                        checked
                          ? "border-primary bg-primary/10 text-foreground font-medium"
                          : "bg-card hover:bg-muted",
                      )}
                    >
                      {m.name}
                    </button>
                  );
                })}
              </div>
            )}
          />
        </fieldset>
      )}

      <div className="flex gap-2">
        {extraActions}
        <Button type="submit" size="lg" className="flex-1" disabled={isSubmitting}>
          {isSubmitting && <Loader2 aria-hidden className="animate-spin" />}
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
