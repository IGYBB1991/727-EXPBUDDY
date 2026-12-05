import { BellRing } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import type { Category } from "@/features/categories/api";
import { CategoryBadge } from "@/features/categories/manage-categories";
import { formatDate, formatMoney } from "@/lib/format";
import { useResolveDue, type RecurringRule } from "./api";

export function ruleName(rule: RecurringRule, category: Category | undefined) {
  return rule.note || category?.name || "Recurring expense";
}

/** A "remind me" rule that is due: add the expense, or skip this one. */
export function DueReminder({ rule, category }: { rule: RecurringRule; category: Category | undefined }) {
  const resolve = useResolveDue();
  const toast = useToast();
  const name = ruleName(rule, category);
  const act = (add: boolean) =>
    resolve.mutate(
      { rule, add },
      {
        onSuccess: () =>
          toast({
            message: add ? `Added ${formatMoney(rule.amount)} · ${name}` : `Skipped ${name} this time`,
          }),
        onError: () => toast({ message: "Couldn't update it. Please try again.", tone: "error" }),
      },
    );
  return (
    <div className="flex flex-wrap items-center gap-3 px-5 py-3">
      {category ? <CategoryBadge category={category} /> : <BellRing aria-hidden className="size-5" />}
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium">{name}</span>
        <span className="text-muted-foreground text-xs">
          {formatMoney(rule.amount)} · due {formatDate(rule.next_run_date)}
        </span>
      </div>
      <div className="flex gap-2">
        <Button size="sm" variant="ghost" disabled={resolve.isPending} onClick={() => act(false)}>
          Skip
        </Button>
        <Button size="sm" disabled={resolve.isPending} onClick={() => act(true)}>
          Add it
        </Button>
      </div>
    </div>
  );
}
