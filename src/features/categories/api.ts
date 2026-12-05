import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { Tables } from "@/lib/database.types";
import { db } from "@/lib/supabase";

export type Category = Tables<"categories">;
export type PaymentMethod = Tables<"payment_methods">;

export const categoryKeys = { all: ["categories"] as const };
export const paymentMethodKeys = { all: ["payment-methods"] as const };

export function useCategories() {
  return useQuery({
    queryKey: categoryKeys.all,
    queryFn: async (): Promise<Category[]> => {
      const { data, error } = await db()
        .from("categories")
        .select("*")
        .order("archived")
        .order("sort_order")
        .order("name");
      if (error) throw error;
      return data;
    },
  });
}

export function usePaymentMethods() {
  return useQuery({
    queryKey: paymentMethodKeys.all,
    queryFn: async (): Promise<PaymentMethod[]> => {
      const { data, error } = await db()
        .from("payment_methods")
        .select("*")
        .order("archived")
        .order("sort_order")
        .order("name");
      if (error) throw error;
      return data;
    },
  });
}

// ---- Changes (shared by categories and payment methods) --------------------

type ListTable = "categories" | "payment_methods";
const keysFor = (table: ListTable) => (table === "categories" ? categoryKeys.all : paymentMethodKeys.all);

export class InUseError extends Error {}

// Edits, adds, reorders and deletes with the list updating straight away.
export function useListMutations<T extends Category | PaymentMethod>(table: ListTable) {
  const qc = useQueryClient();
  const key = keysFor(table);

  async function optimistic(change: (rows: T[]) => T[]) {
    await qc.cancelQueries({ queryKey: key });
    const before = qc.getQueryData<T[]>(key);
    if (before) qc.setQueryData<T[]>(key, change(before));
    return { before };
  }
  const rollback = (_e: unknown, _v: unknown, ctx: { before: T[] | undefined } | undefined) =>
    qc.setQueryData(key, ctx?.before);
  const refresh = () => qc.invalidateQueries({ queryKey: key });

  const update = useMutation({
    mutationFn: async ({ id, changes }: { id: string; changes: Partial<T> }) => {
      const { error } = await db()
        .from(table)
        .update(changes as never)
        .eq("id", id);
      if (error) throw error;
    },
    onMutate: ({ id, changes }) =>
      optimistic((rows) => rows.map((r) => (r.id === id ? { ...r, ...changes } : r))),
    onError: rollback,
    onSettled: refresh,
  });

  const create = useMutation({
    mutationFn: async (row: Partial<T> & { id: string; name: string }) => {
      const { error } = await db()
        .from(table)
        .insert(row as never);
      if (error) throw error;
    },
    onMutate: (row) =>
      optimistic((rows) => [
        ...rows,
        { archived: false, created_at: "", updated_at: "", user_id: "", ...row } as unknown as T,
      ]),
    onError: rollback,
    onSettled: refresh,
  });

  // Swaps sort_order with the neighbour above or below.
  const move = useMutation({
    mutationFn: async ({ a, b }: { a: T; b: T }) => {
      // Two updates; give them distinct orders first in case both were equal.
      const orderA = b.sort_order === a.sort_order ? a.sort_order + 1 : b.sort_order;
      const results = await Promise.all([
        db().from(table).update({ sort_order: orderA }).eq("id", a.id),
        db().from(table).update({ sort_order: a.sort_order }).eq("id", b.id),
      ]);
      const failed = results.find((r) => r.error);
      if (failed?.error) throw failed.error;
    },
    onMutate: ({ a, b }) =>
      optimistic((rows) =>
        rows
          .map((r) =>
            r.id === a.id
              ? { ...r, sort_order: b.sort_order === a.sort_order ? a.sort_order + 1 : b.sort_order }
              : r.id === b.id
                ? { ...r, sort_order: a.sort_order }
                : r,
          )
          .sort((x, y) => x.sort_order - y.sort_order),
      ),
    onError: rollback,
    onSettled: refresh,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db().from(table).delete().eq("id", id);
      // 23503: transactions, rules or budgets still use it.
      if (error?.code === "23503") throw new InUseError();
      if (error) throw error;
    },
    onMutate: (id) => optimistic((rows) => rows.filter((r) => r.id !== id)),
    onError: rollback,
    onSettled: refresh,
  });

  return { update, create, move, remove };
}
