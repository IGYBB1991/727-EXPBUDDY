import { useMemo } from "react";

import { useCategories } from "@/features/categories/api";
import { useBudgets, useMonthSpend } from "./api";
import { buildBudgetSummary } from "./summary";

/** Budgets, spending and categories for one month, put together. */
export function useBudgetSummary(month: string, today: string) {
  const categories = useCategories();
  const budgets = useBudgets();
  const spend = useMonthSpend(month);
  const summary = useMemo(
    () =>
      categories.data && budgets.data && spend.data
        ? buildBudgetSummary({
            categories: categories.data,
            budgets: budgets.data,
            spend: spend.data,
            month,
            today,
          })
        : undefined,
    [categories.data, budgets.data, spend.data, month, today],
  );
  return {
    summary,
    spend: spend.data,
    budgets: budgets.data,
    isPending: categories.isPending || budgets.isPending || spend.isPending,
    isError: categories.isError || budgets.isError || spend.isError,
  };
}
