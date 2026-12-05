import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";

import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { BudgetState, BudgetStatus } from "./budget-math";

export const STATE_TEXT: Record<BudgetState, string> = {
  good: "On track",
  warning: "Close to limit",
  over: "Over budget",
};
const STATE_ICON = { good: CircleCheck, warning: TriangleAlert, over: CircleAlert };
const STATE_BAR: Record<BudgetState, string> = { good: "bg-good", warning: "bg-warning", over: "bg-over" };
const STATE_INK: Record<BudgetState, string> = {
  good: "text-good",
  warning: "text-warning",
  over: "text-over",
};

/** Icon + words for a budget state, so colour is never the only signal. */
export function StateLabel({ state, className }: { state: BudgetState; className?: string }) {
  const Icon = STATE_ICON[state];
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-medium", className)}>
      <Icon aria-hidden className={cn("size-3.5", STATE_INK[state])} />
      {STATE_TEXT[state]}
    </span>
  );
}

export function cents(n: number) {
  return formatMoney(n / 100);
}

/** "S$12.30 left" or "S$4.00 over". */
export function remainingText(remaining: number) {
  return remaining < 0 ? `${cents(-remaining)} over` : `${cents(remaining)} left`;
}

/** A progress bar; the label next to it carries the numbers. */
export function BudgetBar({ status, label }: { status: BudgetStatus; label: string }) {
  const percent = Number.isFinite(status.ratio) ? Math.round(status.ratio * 100) : 100;
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(percent, 100)}
      aria-valuetext={`${Number.isFinite(status.ratio) ? `${percent}%` : "All"} used, ${STATE_TEXT[status.state]}`}
      className="bg-muted h-2 overflow-hidden rounded-full"
    >
      <div
        className={cn("h-full rounded-full", STATE_BAR[status.state])}
        style={{ width: `${Math.min(percent, 100)}%` }}
      />
    </div>
  );
}
