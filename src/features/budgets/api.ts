import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { transactionKeys } from "@/features/transactions/api";
import type { Tables } from "@/lib/database.types";
import { db } from "@/lib/supabase";
import { addMonths, monthEnd, ROLLOVER_MONTHS } from "./budget-math";
import type { SpendRow } from "./summary";

export type Budget = Tables<"budgets">;

export const budgetKeys = { all: ["budgets"] as const };

// Spending queries live under the transactions key, so adding, editing or
// deleting an expense refreshes them too.
export const spendKeys = {
  byCategory: (month: string) => [...transactionKeys.all, "spend", "by-category", month] as const,
  between: (from: string, to: string) => [...transactionKeys.all, "spend", "between", from, to] as const,
};

export function useBudgets() {
  return useQuery({
    queryKey: budgetKeys.all,
    queryFn: async (): Promise<Budget[]> => {
      const { data, error } = await db().from("budgets").select("*").order("effective_from");
      if (error) throw error;
      return data;
    },
  });
}

/** Spending per category per month, for `month` and the months a rollover can reach back to. */
export function useMonthSpend(month: string) {
  return useQuery({
    queryKey: spendKeys.byCategory(month),
    queryFn: async (): Promise<SpendRow[]> => {
      const { data, error } = await db().rpc("category_month_spend", {
        p_from: addMonths(month, -ROLLOVER_MONTHS),
        p_to: monthEnd(month),
      });
      if (error) throw error;
      return data;
    },
  });
}

export function useSpendBetween(from: string, to: string) {
  return useQuery({
    queryKey: spendKeys.between(from, to),
    queryFn: async (): Promise<number> => {
      const { data, error } = await db().rpc("spend_between", { p_from: from, p_to: to });
      if (error) throw error;
      return Number(data);
    },
  });
}

export type BudgetChange = Pick<Budget, "category_id" | "amount" | "rollover" | "effective_from">;

/**
 * Sets budgets from a month onwards (one row per category and month; saving
 * again in the same month replaces it). Amount 0 means "no budget".
 */
export function useSetBudgets() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (changes: BudgetChange[]) => {
      const { error } = await db()
        .from("budgets")
        .upsert(changes, { onConflict: "user_id,category_id,effective_from" });
      if (error) throw error;
    },
    onMutate: async (changes) => {
      await qc.cancelQueries({ queryKey: budgetKeys.all });
      const before = qc.getQueryData<Budget[]>(budgetKeys.all);
      if (before) {
        const same = (b: Budget, c: BudgetChange) =>
          b.category_id === c.category_id && b.effective_from === c.effective_from;
        const kept = before.filter((b) => !changes.some((c) => same(b, c)));
        const added = changes.map((c): Budget => ({
          ...c,
          id: before.find((b) => same(b, c))?.id ?? crypto.randomUUID(),
          user_id: "",
          created_at: "",
          updated_at: "",
        }));
        qc.setQueryData<Budget[]>(budgetKeys.all, [...kept, ...added]);
      }
      return { before };
    },
    onError: (_e: unknown, _v, ctx) => qc.setQueryData(budgetKeys.all, ctx?.before),
    onSettled: () => qc.invalidateQueries({ queryKey: budgetKeys.all }),
  });
}
