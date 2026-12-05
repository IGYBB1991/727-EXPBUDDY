import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import {
  InUseError,
  useListMutations,
  usePaymentMethods,
  type PaymentMethod,
} from "@/features/categories/api";

const KINDS = [
  ["cash", "Cash"],
  ["paynow", "PayNow"],
  ["debit", "Debit card"],
  ["credit", "Credit card"],
  ["ewallet", "E-wallet"],
  ["other", "Other"],
] as const;

export function ManagePaymentMethods() {
  const methods = usePaymentMethods();
  const { update, create, move, remove } = useListMutations<PaymentMethod>("payment_methods");
  const toast = useToast();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<PaymentMethod["kind"]>("credit");

  const all = methods.data ?? [];
  const active = all.filter((m) => !m.archived);
  const archived = all.filter((m) => m.archived);

  const onSaveError = (e: unknown) =>
    toast({
      message:
        (e as { code?: string }).code === "23505"
          ? "You already have a payment method with that name."
          : "Couldn't save. Please try again.",
      tone: "error",
    });

  function add(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    create.mutate(
      {
        id: crypto.randomUUID(),
        name: trimmed,
        kind,
        sort_order: Math.max(0, ...all.map((m) => m.sort_order)) + 1,
      },
      { onError: onSaveError },
    );
    setName("");
  }

  function rename(m: PaymentMethod, value: string) {
    const trimmed = value.trim();
    if (trimmed && trimmed !== m.name)
      update.mutate({ id: m.id, changes: { name: trimmed } }, { onError: onSaveError });
  }

  function del(m: PaymentMethod) {
    remove.mutate(m.id, {
      onError: (e) =>
        toast({
          message:
            e instanceof InUseError
              ? `${m.name} is used by some expenses, so it can't be deleted. Archive it instead.`
              : "Couldn't delete. Please try again.",
          tone: "error",
          duration: 7000,
        }),
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Payment methods</CardTitle>
        <CardDescription>The cards and accounts you pay with. Tap a name to rename it.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {methods.isPending ? (
          <Skeleton className="h-40" />
        ) : (
          <ul className="divide-y rounded-lg border">
            {active.map((m, i) => (
              <li key={`${m.id}-${m.name}`} className="flex flex-wrap items-center gap-1 p-1 pl-2">
                <Input
                  aria-label="Name"
                  defaultValue={m.name}
                  maxLength={40}
                  className="focus-visible:border-input h-11 min-w-0 basis-full border-transparent bg-transparent shadow-none sm:flex-1 sm:basis-0"
                  onBlur={(e) => rename(m, e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                />
                <NativeSelect
                  aria-label={`Type of ${m.name}`}
                  className="min-w-0 flex-1 sm:w-36 sm:flex-none"
                  value={m.kind}
                  onChange={(e) =>
                    update.mutate({ id: m.id, changes: { kind: e.target.value as PaymentMethod["kind"] } })
                  }
                >
                  {KINDS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </NativeSelect>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Move ${m.name} up`}
                  disabled={i === 0}
                  onClick={() => move.mutate({ a: m, b: active[i - 1]! })}
                >
                  <ArrowUp aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Move ${m.name} down`}
                  disabled={i === active.length - 1}
                  onClick={() => move.mutate({ a: m, b: active[i + 1]! })}
                >
                  <ArrowDown aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Archive ${m.name}`}
                  onClick={() => update.mutate({ id: m.id, changes: { archived: true } })}
                >
                  <Archive aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={add} className="flex flex-wrap items-end gap-2">
          <div className="flex min-w-40 flex-1 flex-col gap-2">
            <Label htmlFor="new-method">New payment method</Label>
            <Input
              id="new-method"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. DBS Altitude"
              maxLength={40}
            />
          </div>
          <NativeSelect
            aria-label="Type"
            className="w-36"
            value={kind}
            onChange={(e) => setKind(e.target.value as PaymentMethod["kind"])}
          >
            {KINDS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
          <Button type="submit" variant="outline" disabled={!name.trim()}>
            <Plus aria-hidden /> Add
          </Button>
        </form>

        {archived.length > 0 && (
          <details className="text-sm">
            <summary className="text-muted-foreground flex min-h-11 cursor-pointer items-center">
              Archived ({archived.length})
            </summary>
            <ul className="divide-y rounded-lg border">
              {archived.map((m) => (
                <li key={m.id} className="flex items-center gap-1 py-1 pr-1 pl-3">
                  <span className="text-muted-foreground flex-1 truncate">{m.name}</span>
                  <Button
                    variant="ghost"
                    onClick={() => update.mutate({ id: m.id, changes: { archived: false } })}
                  >
                    <ArchiveRestore aria-hidden /> Restore
                  </Button>
                  <Button variant="ghost" size="icon" aria-label={`Delete ${m.name}`} onClick={() => del(m)}>
                    <Trash2 aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </CardContent>
    </Card>
  );
}
