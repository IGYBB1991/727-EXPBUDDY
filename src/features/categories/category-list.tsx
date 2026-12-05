import { Skeleton } from "@/components/ui/skeleton";

import type { Category } from "./api";

export function CategoryList({
  categories,
  loading,
}: {
  categories: Category[] | undefined;
  loading: boolean;
}) {
  if (loading || !categories) {
    return (
      <ul aria-busy="true" aria-label="Loading categories" className="grid grid-cols-2 gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <li key={i}>
            <Skeleton className="h-11" />
          </li>
        ))}
      </ul>
    );
  }
  const active = categories.filter((c) => !c.archived);
  if (active.length === 0) {
    return <p className="text-muted-foreground text-sm">No categories yet.</p>;
  }
  return (
    <ul className="grid grid-cols-2 gap-2">
      {active.map((c) => (
        <li key={c.id} className="bg-card flex min-h-11 items-center gap-2 rounded-md border px-3 text-sm">
          <span
            aria-hidden
            className="flex size-7 shrink-0 items-center justify-center rounded-full text-base"
            style={{ backgroundColor: `${c.color}26` }}
          >
            {c.icon}
          </span>
          <span className="truncate">{c.name}</span>
        </li>
      ))}
    </ul>
  );
}
