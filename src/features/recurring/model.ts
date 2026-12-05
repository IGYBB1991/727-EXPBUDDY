import type { Tables } from "@/lib/database.types";
import {
  addDays,
  firstOnOrAfter,
  isFinished,
  type Frequency,
  type Schedule,
} from "../../../supabase/functions/_shared/schedule";

export type RecurringRule = Tables<"recurring_rules">;

export function scheduleOf(
  rule: Pick<RecurringRule, "frequency" | "interval_n" | "start_date" | "end_date">,
): Schedule {
  return {
    frequency: rule.frequency as Frequency,
    interval_n: rule.interval_n,
    start_date: rule.start_date,
    end_date: rule.end_date,
  };
}

/**
 * The next date to use after a rule is created, edited or resumed: the first
 * occurrence from today on, and never on or before a date it already posted.
 * So a past start date doesn't backfill, a pause doesn't post the missed
 * months on resume, and an edit never posts twice in the same period.
 */
export function freshNextRun(s: Schedule, today: string, lastPosted: string | null): string {
  const from = lastPosted && lastPosted >= today ? addDays(lastPosted, 1) : today;
  return firstOnOrAfter(s, from);
}

export type RuleState = "paused" | "ended" | "due" | "upcoming";

export function ruleState(rule: RecurringRule, today: string): RuleState {
  if (isFinished(scheduleOf(rule), rule.next_run_date)) return "ended";
  if (rule.paused) return "paused";
  return rule.next_run_date <= today ? "due" : "upcoming";
}

// ---- The repeat picker ---------------------------------------------------------

export type Repeat = "week" | "month" | "year" | "custom";
export type CustomUnit = "day" | "month";

export function toFrequency(
  repeat: Repeat,
  n: number,
  unit: CustomUnit,
): Pick<Schedule, "frequency" | "interval_n"> {
  if (repeat === "custom") return { frequency: unit, interval_n: n };
  return { frequency: repeat, interval_n: 1 };
}

export function fromFrequency(frequency: string, n: number): { repeat: Repeat; n: number; unit: CustomUnit } {
  if (n === 1 && (frequency === "week" || frequency === "month" || frequency === "year")) {
    return { repeat: frequency, n: 1, unit: "month" };
  }
  if (frequency === "week") return { repeat: "custom", n: n * 7, unit: "day" };
  if (frequency === "year") return { repeat: "custom", n: n * 12, unit: "month" };
  return { repeat: "custom", n, unit: frequency === "day" ? "day" : "month" };
}
