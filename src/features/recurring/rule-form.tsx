import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { Category, PaymentMethod } from "@/features/categories/api";
import { formatDate } from "@/lib/format";
import { parseAmountInput } from "@/lib/money";
import { cn } from "@/lib/utils";
import { describeSchedule } from "../../../supabase/functions/_shared/schedule";
import { freshNextRun, toFrequency, type Repeat } from "./model";

const schema = z
  .object({
    amount: z.string().refine((v) => parseAmountInput(v) !== null, "Enter an amount, like 19.98"),
    note: z.string().trim().max(200, "Keep it under 200 characters"),
    categoryId: z.string().min(1, "Pick a category"),
    paymentMethodId: z.string(),
    repeat: z.enum(["week", "month", "year", "custom"]),
    customN: z
      .string()
      .regex(/^\d+$/, "Enter a whole number")
      .refine((v) => {
        const n = Number(v);
        return n >= 1 && n <= 365;
      }, "Between 1 and 365"),
    customUnit: z.enum(["day", "month"]),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a start date"),
    endDate: z.string(),
    mode: z.enum(["auto", "remind"]),
  })
  .refine((v) => v.endDate === "" || v.endDate >= v.startDate, {
    path: ["endDate"],
    message: "The end date can't be before the start date",
  });

export type RuleValues = z.infer<typeof schema>;

const REPEATS: Array<{ value: Repeat; label: string }> = [
  { value: "week", label: "Weekly" },
  { value: "month", label: "Monthly" },
  { value: "year", label: "Yearly" },
  { value: "custom", label: "Custom" },
];

const MODES = [
  { value: "auto", label: "Add it automatically", help: "The expense is added on the day." },
  { value: "remind", label: "Remind me", help: "It shows on Home so you can add or skip it." },
] as const;

function Choice({
  checked,
  onClick,
  children,
  className,
}: {
  checked: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onClick}
      className={cn(
        "focus-visible:ring-ring/50 min-h-11 rounded-md border px-3 text-sm transition-colors focus-visible:ring-[3px] focus-visible:outline-none",
        checked ? "border-primary bg-primary/10 font-medium" : "bg-card hover:bg-muted",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function RuleForm({
  categories,
  paymentMethods,
  defaultValues,
  today,
  lastPosted,
  submitLabel,
  onSubmit,
  extra,
}: {
  categories: Category[];
  paymentMethods: PaymentMethod[];
  defaultValues: RuleValues;
  today: string;
  lastPosted: string | null;
  submitLabel: string;
  onSubmit: (values: RuleValues) => void | Promise<void>;
  extra?: React.ReactNode;
}) {
  const form = useForm<RuleValues>({ resolver: zodResolver(schema), defaultValues });
  const { errors, isSubmitting } = form.formState;
  const [repeat, customN, customUnit, startDate, endDate, mode] = useWatch({
    control: form.control,
    name: ["repeat", "customN", "customUnit", "startDate", "endDate", "mode"],
  });

  const n = Number(customN);
  const validN = Number.isInteger(n) && n >= 1 && n <= 365;
  const validStart = /^\d{4}-\d{2}-\d{2}$/.test(startDate);
  const freq = toFrequency(repeat, validN ? n : 1, customUnit);
  let preview: string | null = null;
  if (validStart && (repeat !== "custom" || validN)) {
    const next = freshNextRun(
      { ...freq, start_date: startDate, end_date: endDate || null },
      today,
      lastPosted,
    );
    preview =
      endDate && next > endDate
        ? "It has no dates left before the end date."
        : `${describeSchedule(freq)}. Next: ${formatDate(next)}${next === today && mode === "auto" ? " (added today)" : ""}.`;
  }

  const err = (id: string, message?: string) =>
    message ? (
      <p id={id} className="text-destructive text-sm">
        {message}
      </p>
    ) : null;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
      <div className="flex flex-col gap-2">
        <Label htmlFor="rule-amount">Amount</Label>
        <div className="relative">
          <span
            aria-hidden
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xl"
          >
            S$
          </span>
          <Input
            id="rule-amount"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            className="h-14 pl-11 text-2xl font-semibold tabular-nums"
            aria-invalid={errors.amount ? true : undefined}
            aria-describedby={errors.amount ? "rule-amount-error" : undefined}
            {...form.register("amount")}
          />
        </div>
        {err("rule-amount-error", errors.amount?.message)}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="rule-note">Name</Label>
        <Input
          id="rule-note"
          placeholder="Like Netflix or Rent (optional)"
          maxLength={200}
          autoComplete="off"
          {...form.register("note")}
        />
        {err("rule-note-error", errors.note?.message)}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="rule-category">Category</Label>
          <NativeSelect
            id="rule-category"
            aria-invalid={errors.categoryId ? true : undefined}
            {...form.register("categoryId")}
          >
            <option value="" disabled>
              Pick one
            </option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.icon} {c.name}
              </option>
            ))}
          </NativeSelect>
          {err("rule-category-error", errors.categoryId?.message)}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="rule-method">Paid with</Label>
          <NativeSelect id="rule-method" {...form.register("paymentMethodId")}>
            <option value="">Not set</option>
            {paymentMethods.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Repeats</legend>
        <Controller
          control={form.control}
          name="repeat"
          render={({ field }) => (
            <div role="radiogroup" aria-label="Repeats" className="grid grid-cols-4 gap-2">
              {REPEATS.map((r) => (
                <Choice
                  key={r.value}
                  checked={field.value === r.value}
                  onClick={() => field.onChange(r.value)}
                >
                  {r.label}
                </Choice>
              ))}
            </div>
          )}
        />
        {repeat === "custom" && (
          <div className="flex items-center gap-2 text-sm">
            <Label htmlFor="rule-n">Every</Label>
            <Input
              id="rule-n"
              inputMode="numeric"
              className="w-20 text-center tabular-nums"
              aria-invalid={errors.customN ? true : undefined}
              aria-describedby={errors.customN ? "rule-n-error" : undefined}
              {...form.register("customN")}
            />
            <NativeSelect aria-label="Unit" className="w-32" {...form.register("customUnit")}>
              <option value="day">days</option>
              <option value="month">months</option>
            </NativeSelect>
          </div>
        )}
        {err("rule-n-error", errors.customN?.message)}
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="rule-start">Starts</Label>
          <Input id="rule-start" type="date" {...form.register("startDate")} />
          {err("rule-start-error", errors.startDate?.message)}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="rule-end">Ends (optional)</Label>
          <Input
            id="rule-end"
            type="date"
            aria-invalid={errors.endDate ? true : undefined}
            aria-describedby={errors.endDate ? "rule-end-error" : undefined}
            {...form.register("endDate")}
          />
        </div>
      </div>
      {err("rule-end-error", errors.endDate?.message)}

      <fieldset>
        <legend className="mb-2 text-sm font-medium">When it's due</legend>
        <Controller
          control={form.control}
          name="mode"
          render={({ field }) => (
            <div role="radiogroup" aria-label="When it's due" className="grid gap-2 sm:grid-cols-2">
              {MODES.map((m) => (
                <Choice
                  key={m.value}
                  checked={field.value === m.value}
                  onClick={() => field.onChange(m.value)}
                  className="flex flex-col items-start py-2 text-left"
                >
                  <span>{m.label}</span>
                  <span className="text-muted-foreground text-xs font-normal">{m.help}</span>
                </Choice>
              ))}
            </div>
          )}
        />
      </fieldset>

      {preview && (
        <p className="bg-muted rounded-md px-3 py-2 text-sm" aria-live="polite">
          {preview}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting && <Loader2 aria-hidden className="animate-spin" />}
          {submitLabel}
        </Button>
        {extra}
      </div>
    </form>
  );
}
