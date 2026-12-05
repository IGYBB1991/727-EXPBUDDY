import { Cell, Pie, PieChart, Tooltip } from "recharts";

import { cents } from "@/features/budgets/budget-meter";
import type { Slice } from "./donut-data";

const percent = (share: number) => `${Math.round(share * 100)}%`;

function SliceTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: unknown }>;
}) {
  const slice = active ? (payload?.[0]?.payload as Slice | undefined) : undefined;
  if (!slice) return null;
  return (
    <div className="bg-card rounded-md border px-3 py-2 text-sm shadow-md">
      <p className="flex items-center gap-1.5 font-medium">
        <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: slice.color }} />
        {slice.name}
      </p>
      <p className="tabular-nums">
        {cents(slice.value)} <span className="text-muted-foreground">· {percent(slice.share)}</span>
      </p>
    </div>
  );
}

/**
 * Where the month's money went: a donut (colour = category) beside a ranked
 * table that doubles as its legend and gives the exact numbers.
 */
export function SpendingDonut({ slices, total }: { slices: Slice[]; total: number }) {
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
      <div className="relative size-44 shrink-0" aria-hidden>
        <PieChart width={176} height={176} accessibilityLayer={false}>
          <Pie
            data={slices}
            dataKey="value"
            nameKey="name"
            innerRadius={56}
            outerRadius={84}
            startAngle={90}
            endAngle={-270}
            stroke="var(--card)"
            strokeWidth={2}
            isAnimationActive={false}
            rootTabIndex={-1}
          >
            {slices.map((s) => (
              <Cell key={s.id} fill={s.color} />
            ))}
          </Pie>
          <Tooltip content={SliceTooltip} />
        </PieChart>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-muted-foreground text-xs">Total</span>
          <span className="text-sm font-semibold tabular-nums">{cents(total)}</span>
        </div>
      </div>
      <table className="w-full text-sm">
        <caption className="sr-only">Spending by category this month</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">Category</th>
            <th scope="col">Amount</th>
            <th scope="col">Share</th>
          </tr>
        </thead>
        <tbody>
          {slices.map((s) => (
            <tr key={s.id} className="border-b last:border-0">
              <th scope="row" className="py-2 pr-2 text-left font-normal">
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className="size-3 shrink-0 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  <span aria-hidden>{s.icon}</span>
                  <span className="truncate">{s.name}</span>
                </span>
              </th>
              <td className="py-2 text-right tabular-nums">{cents(s.value)}</td>
              <td className="text-muted-foreground w-12 py-2 text-right tabular-nums">{percent(s.share)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
