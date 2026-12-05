import { zodResolver } from "@hookform/resolvers/zod";
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { InUseError, useCategories, useListMutations, type Category } from "./api";

export const COLORS = [
  "#e8590c",
  "#2f9e44",
  "#1971c2",
  "#7048e8",
  "#f59f00",
  "#d6336c",
  "#e03131",
  "#a0522d",
  "#ae3ec9",
  "#0c8599",
  "#5c7cfa",
  "#495057",
];
const EMOJIS = [
  "🍜",
  "☕",
  "🛒",
  "🚇",
  "🚕",
  "🏠",
  "💡",
  "📱",
  "🛍️",
  "🩺",
  "💊",
  "🐾",
  "🎬",
  "🎮",
  "✈️",
  "🔁",
  "🛡️",
  "🎁",
  "👶",
  "📚",
  "💇",
  "🏋️",
  "⛽",
  "🏷️",
];

const schema = z.object({
  name: z.string().trim().min(1, "Give it a name").max(40, "Keep it under 40 characters"),
  icon: z.string().trim().min(1, "Pick an emoji").max(16),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});
type Values = z.infer<typeof schema>;

export function ManageCategories() {
  const categories = useCategories();
  const { update, create, move, remove } = useListMutations<Category>("categories");
  const toast = useToast();
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);

  const all = categories.data ?? [];
  const active = all.filter((c) => !c.archived);
  const archived = all.filter((c) => c.archived);

  function save(values: Values) {
    const onError = (e: unknown) =>
      toast({
        message:
          (e as { code?: string }).code === "23505"
            ? "You already have a category with that name."
            : "Couldn't save the category. Please try again.",
        tone: "error",
      });
    if (editing === "new") {
      const maxOrder = Math.max(0, ...all.map((c) => c.sort_order));
      create.mutate({ id: crypto.randomUUID(), ...values, sort_order: maxOrder + 1 }, { onError });
    } else if (editing) {
      update.mutate({ id: editing.id, changes: values }, { onError });
    }
    setEditing(null);
  }

  function setArchived(c: Category, archivedNow: boolean) {
    update.mutate({ id: c.id, changes: { archived: archivedNow } });
    toast({
      message: archivedNow ? `${c.name} archived. Past expenses keep it.` : `${c.name} is back`,
      action: {
        label: "Undo",
        onClick: () => update.mutate({ id: c.id, changes: { archived: !archivedNow } }),
      },
    });
    setEditing(null);
  }

  function confirmDelete(c: Category) {
    remove.mutate(c.id, {
      onError: (e) =>
        toast({
          message:
            e instanceof InUseError
              ? `${c.name} is used by expenses, budgets or recurring items, so it can't be deleted. Archive it instead.`
              : "Couldn't delete the category. Please try again.",
          tone: "error",
          duration: 7000,
        }),
    });
    setDeleting(null);
    setEditing(null);
  }

  const current = editing === "new" ? null : editing;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Categories</CardTitle>
        <CardDescription>Tap one to rename it or change its colour and emoji.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {categories.isPending ? (
          <div aria-busy="true" className="flex flex-col gap-2">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : (
          <ul className="divide-y rounded-lg border">
            {active.map((c, i) => (
              <li key={c.id} className="flex items-center gap-1 pr-1">
                <button
                  type="button"
                  onClick={() => setEditing(c)}
                  className="hover:bg-muted/50 focus-visible:ring-ring/50 flex min-h-12 flex-1 items-center gap-3 px-3 text-left text-sm focus-visible:ring-[3px] focus-visible:outline-none focus-visible:ring-inset"
                >
                  <CategoryBadge category={c} />
                  <span className="truncate">{c.name}</span>
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Move ${c.name} up`}
                  disabled={i === 0}
                  onClick={() => move.mutate({ a: c, b: active[i - 1]! })}
                >
                  <ArrowUp aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Move ${c.name} down`}
                  disabled={i === active.length - 1}
                  onClick={() => move.mutate({ a: c, b: active[i + 1]! })}
                >
                  <ArrowDown aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <Button variant="outline" className="self-start" onClick={() => setEditing("new")}>
          <Plus aria-hidden /> Add category
        </Button>

        {archived.length > 0 && (
          <details className="text-sm">
            <summary className="text-muted-foreground flex min-h-11 cursor-pointer items-center">
              Archived ({archived.length})
            </summary>
            <ul className="divide-y rounded-lg border">
              {archived.map((c) => (
                <li key={c.id} className="flex items-center gap-3 py-1 pr-1 pl-3">
                  <CategoryBadge category={c} />
                  <span className="text-muted-foreground flex-1 truncate">{c.name}</span>
                  <Button variant="ghost" onClick={() => setArchived(c, false)}>
                    <ArchiveRestore aria-hidden /> Restore
                  </Button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </CardContent>

      <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        {editing !== null && (
          <SheetContent title={current ? "Edit category" : "New category"}>
            <CategoryForm
              key={current?.id ?? "new"}
              defaultValues={
                current
                  ? { name: current.name, icon: current.icon, color: current.color }
                  : { name: "", icon: "🏷️", color: COLORS[all.length % COLORS.length]! }
              }
              onSubmit={save}
              extra={
                current && (
                  <div className="flex flex-wrap gap-2 border-t pt-4">
                    <Button type="button" variant="outline" onClick={() => setArchived(current, true)}>
                      <Archive aria-hidden /> Archive
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="text-destructive"
                      onClick={() => setDeleting(current)}
                    >
                      <Trash2 aria-hidden /> Delete
                    </Button>
                  </div>
                )
              }
            />
          </SheetContent>
        )}
      </Sheet>
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${deleting?.name ?? "category"}?`}
        description="This only works if no expenses use it. Otherwise, archive it to hide it while keeping your history."
        confirmLabel="Delete"
        onConfirm={() => deleting && confirmDelete(deleting)}
      />
    </Card>
  );
}

export function CategoryBadge({ category }: { category: Pick<Category, "icon" | "color"> }) {
  return (
    <span
      aria-hidden
      className="flex size-8 shrink-0 items-center justify-center rounded-full text-base"
      style={{ backgroundColor: `${category.color}26`, boxShadow: `inset 0 0 0 2px ${category.color}` }}
    >
      {category.icon}
    </span>
  );
}

function CategoryForm({
  defaultValues,
  onSubmit,
  extra,
}: {
  defaultValues: Values;
  onSubmit: (v: Values) => void;
  extra?: React.ReactNode;
}) {
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues });
  const { errors } = form.formState;
  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
      <div className="flex flex-col gap-2">
        <Label htmlFor="cat-name">Name</Label>
        <Input
          id="cat-name"
          autoFocus
          maxLength={40}
          aria-invalid={errors.name ? true : undefined}
          {...form.register("name")}
        />
        {errors.name && <p className="text-destructive text-sm">{errors.name.message}</p>}
      </div>

      <Controller
        control={form.control}
        name="icon"
        render={({ field }) => (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Emoji</legend>
            <div className="flex flex-wrap gap-1">
              {EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  aria-label={e}
                  aria-pressed={field.value === e}
                  onClick={() => field.onChange(e)}
                  className={cn(
                    "hover:bg-muted focus-visible:ring-ring/50 flex size-11 items-center justify-center rounded-md text-xl focus-visible:ring-[3px] focus-visible:outline-none",
                    field.value === e && "bg-primary/15 ring-primary ring-2",
                  )}
                >
                  {e}
                </button>
              ))}
            </div>
            <Label htmlFor="cat-icon" className="text-muted-foreground mt-1 text-xs font-normal">
              Or type any emoji
            </Label>
            <Input
              id="cat-icon"
              className="w-24 text-center text-xl"
              maxLength={16}
              value={field.value}
              onChange={field.onChange}
            />
          </fieldset>
        )}
      />

      <Controller
        control={form.control}
        name="color"
        render={({ field }) => (
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Colour</legend>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Colour ${c}`}
                  aria-pressed={field.value === c}
                  onClick={() => field.onChange(c)}
                  className="focus-visible:ring-ring/50 flex size-11 items-center justify-center rounded-full focus-visible:ring-[3px] focus-visible:outline-none"
                >
                  <span
                    className={cn(
                      "size-8 rounded-full",
                      field.value === c && "ring-foreground ring-offset-card ring-2 ring-offset-2",
                    )}
                    style={{ backgroundColor: c }}
                  />
                </button>
              ))}
            </div>
          </fieldset>
        )}
      />

      <Button type="submit" size="lg">
        Save
      </Button>
      {extra}
    </form>
  );
}
