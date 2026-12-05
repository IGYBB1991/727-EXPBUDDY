import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { transactionKeys } from "@/features/transactions/api";
import type { TablesInsert } from "@/lib/database.types";
import { addDays } from "@/lib/dates";
import { todayInSingapore } from "@/lib/format";
import { db } from "@/lib/supabase";
import { firstAfter } from "../../../supabase/functions/_shared/schedule";
import { freshNextRun, scheduleOf, type RecurringRule } from "./model";

export type { RecurringRule };

export const recurringKeys = {
  all: ["recurring"] as const,
  rules: () => [...recurringKeys.all, "rules"] as const,
  upcoming: (today: string, days: number) => [...recurringKeys.all, "upcoming", today, days] as const,
  // Under the transactions key: changes to expenses refresh it.
  lastPosted: [...transactionKeys.all, "recurring-last-posted"] as const,
};

export function useRecurringRules() {
  return useQuery({
    queryKey: recurringKeys.rules(),
    queryFn: async (): Promise<RecurringRule[]> => {
      const { data, error } = await db()
        .from("recurring_rules")
        .select("*")
        .order("next_run_date")
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });
}

export type LastPosted = Map<string, { last: string; count: number }>;

export function useLastPosted() {
  return useQuery({
    queryKey: recurringKeys.lastPosted,
    queryFn: async (): Promise<LastPosted> => {
      const { data, error } = await db()
        .from("recurring_last_posted")
        .select("recurring_rule_id, last_posted, times_posted");
      if (error) throw error;
      return new Map(
        data
          .filter((r) => r.recurring_rule_id && r.last_posted)
          .map((r) => [r.recurring_rule_id!, { last: r.last_posted!, count: r.times_posted ?? 0 }]),
      );
    },
  });
}

/** Active rules due within the next `days` days (including any overdue ones). */
export function useUpcomingRecurring(today: string, days = 7) {
  return useQuery({
    queryKey: recurringKeys.upcoming(today, days),
    queryFn: async (): Promise<RecurringRule[]> => {
      const { data, error } = await db()
        .from("recurring_rules")
        .select("*")
        .eq("paused", false)
        .lte("next_run_date", addDays(today, days))
        .order("next_run_date")
        .limit(20);
      if (error) throw error;
      // A rule past its end date has nothing left to post.
      return data.filter((r) => r.end_date === null || r.next_run_date <= r.end_date);
    },
  });
}

async function lastPostedFor(ruleId: string): Promise<string | null> {
  const { data, error } = await db()
    .from("recurring_last_posted")
    .select("last_posted")
    .eq("recurring_rule_id", ruleId)
    .maybeSingle();
  if (error) throw error;
  return data?.last_posted ?? null;
}

/**
 * Posts the rule's current due date as an expense (skipped if it was already
 * posted) and moves the rule on to its next date.
 */
async function postAndAdvance(rule: RecurringRule, post: boolean) {
  const date = rule.next_run_date;
  if (post) {
    const { error } = await db().from("transactions").upsert(
      {
        category_id: rule.category_id,
        payment_method_id: rule.payment_method_id,
        amount: rule.amount,
        note: rule.note,
        txn_date: date,
        recurring_rule_id: rule.id,
      },
      { onConflict: "recurring_rule_id,txn_date", ignoreDuplicates: true },
    );
    if (error) throw error;
  }
  const { error } = await db()
    .from("recurring_rules")
    .update({ next_run_date: firstAfter(scheduleOf(rule), date) })
    .eq("id", rule.id)
    .eq("next_run_date", date);
  if (error) throw error;
}

function refresh(qc: QueryClient) {
  return Promise.all([
    qc.invalidateQueries({ queryKey: recurringKeys.all }),
    qc.invalidateQueries({ queryKey: transactionKeys.all }),
  ]);
}

/** Updates the cached rules list straight away; returns a rollback. */
async function optimistic(qc: QueryClient, change: (rules: RecurringRule[]) => RecurringRule[]) {
  await qc.cancelQueries({ queryKey: recurringKeys.rules() });
  const before = qc.getQueryData<RecurringRule[]>(recurringKeys.rules());
  if (before) qc.setQueryData(recurringKeys.rules(), change(before));
  return { before };
}

export type RuleInput = Pick<
  TablesInsert<"recurring_rules">,
  | "amount"
  | "category_id"
  | "payment_method_id"
  | "note"
  | "frequency"
  | "interval_n"
  | "start_date"
  | "end_date"
  | "mode"
>;

/**
 * Creates or edits a rule. Its next date is worked out afresh, and only
 * future expenses change: ones it already posted stay as they are. An
 * automatic rule that is due today posts straight away instead of waiting
 * for tonight's job.
 */
export function useSaveRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id: string | null; input: RuleInput }) => {
      const today = todayInSingapore();
      const schedule = scheduleOf({
        ...input,
        interval_n: input.interval_n ?? 1,
        end_date: input.end_date ?? null,
      });
      const next_run_date = freshNextRun(schedule, today, id ? await lastPostedFor(id) : null);
      const { data, error } = id
        ? await db()
            .from("recurring_rules")
            .update({ ...input, next_run_date })
            .eq("id", id)
            .select()
            .single()
        : await db()
            .from("recurring_rules")
            .insert({ ...input, next_run_date })
            .select()
            .single();
      if (error) throw error;
      const finished = data.end_date !== null && data.next_run_date > data.end_date;
      if (data.mode === "auto" && !data.paused && !finished && data.next_run_date <= today) {
        await postAndAdvance(data, true);
        return { rule: data, postedToday: true };
      }
      return { rule: data, postedToday: false };
    },
    onSettled: () => refresh(qc),
  });
}

export function useSetPaused() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ rule, paused }: { rule: RecurringRule; paused: boolean }) => {
      const changes: { paused: boolean; next_run_date?: string } = { paused };
      // Resuming picks up from today: the months it was paused aren't posted.
      if (!paused) {
        changes.next_run_date = freshNextRun(
          scheduleOf(rule),
          todayInSingapore(),
          await lastPostedFor(rule.id),
        );
      }
      const { error } = await db().from("recurring_rules").update(changes).eq("id", rule.id);
      if (error) throw error;
    },
    onMutate: ({ rule, paused }) =>
      optimistic(qc, (rules) => rules.map((r) => (r.id === rule.id ? { ...r, paused } : r))),
    onError: (_e: unknown, _v, ctx) => qc.setQueryData(recurringKeys.rules(), ctx?.before),
    onSettled: () => refresh(qc),
  });
}

/** Deletes a rule. Expenses it already posted are kept. */
export function useDeleteRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (rule: RecurringRule) => {
      const { error } = await db().from("recurring_rules").delete().eq("id", rule.id);
      if (error) throw error;
    },
    onMutate: (rule) => optimistic(qc, (rules) => rules.filter((r) => r.id !== rule.id)),
    onError: (_e: unknown, _v, ctx) => qc.setQueryData(recurringKeys.rules(), ctx?.before),
    onSettled: () => refresh(qc),
  });
}

/** For "remind" rules: add the due expense, or skip it. Either way the rule moves on. */
export function useResolveDue() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ rule, add }: { rule: RecurringRule; add: boolean }) => postAndAdvance(rule, add),
    onMutate: ({ rule }) =>
      optimistic(qc, (rules) =>
        rules.map((r) =>
          r.id === rule.id ? { ...r, next_run_date: firstAfter(scheduleOf(rule), rule.next_run_date) } : r,
        ),
      ),
    onError: (_e: unknown, _v, ctx) => qc.setQueryData(recurringKeys.rules(), ctx?.before),
    onSettled: () => refresh(qc),
  });
}
