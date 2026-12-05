import { Search, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { Category, PaymentMethod } from "@/features/categories/api";
import { hasFilters, NO_FILTERS, type TransactionFilters } from "./model";

export function TransactionFiltersBar({
  value,
  onChange,
  categories,
  paymentMethods,
}: {
  value: TransactionFilters;
  onChange: (f: TransactionFilters) => void;
  categories: Category[];
  paymentMethods: PaymentMethod[];
}) {
  // Search waits for a short pause in typing before querying.
  const [search, setSearch] = useState(value.search);
  useEffect(() => {
    if (search === value.search) return;
    const timer = window.setTimeout(() => onChange({ ...value, search }), 300);
    return () => window.clearTimeout(timer);
  }, [search, value, onChange]);

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search
          aria-hidden
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        />
        <Input
          type="search"
          aria-label="Search notes"
          placeholder="Search notes"
          className="pl-9"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 items-end gap-2 md:grid-cols-4">
        <NativeSelect
          aria-label="Category"
          value={value.categoryId ?? ""}
          onChange={(e) => onChange({ ...value, categoryId: e.target.value || null })}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.icon} {c.name}
              {c.archived ? " (archived)" : ""}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Payment method"
          value={value.paymentMethodId ?? ""}
          onChange={(e) => onChange({ ...value, paymentMethodId: e.target.value || null })}
        >
          <option value="">All payment methods</option>
          {paymentMethods.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </NativeSelect>
        <div className="flex flex-col gap-1">
          <Label htmlFor="filter-from" className="text-muted-foreground text-xs font-normal">
            From
          </Label>
          <Input
            id="filter-from"
            type="date"
            value={value.from ?? ""}
            max={value.to ?? undefined}
            onChange={(e) => onChange({ ...value, from: e.target.value || null })}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="filter-to" className="text-muted-foreground text-xs font-normal">
            To
          </Label>
          <Input
            id="filter-to"
            type="date"
            value={value.to ?? ""}
            min={value.from ?? undefined}
            onChange={(e) => onChange({ ...value, to: e.target.value || null })}
          />
        </div>
      </div>
      {hasFilters(value) && (
        <Button
          variant="ghost"
          className="self-start"
          onClick={() => {
            setSearch("");
            onChange(NO_FILTERS);
          }}
        >
          <X aria-hidden /> Clear filters
        </Button>
      )}
    </div>
  );
}
