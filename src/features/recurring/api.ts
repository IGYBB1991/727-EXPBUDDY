import { useQuery } from "@tanstack/react-query";

import type { Tables } from "@/lib/database.types";
import { addDays } from "@/lib/dates";
import { db } from "@/lib/supabase";

export type RecurringRule = Tables<"recurring_rules">;

export const recurringKeys = {
  all: ["recurring"] as const,
  upcoming: (today: string, days: number) => [...recurringKeys.all, "upcoming", today, days] as const,
};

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
