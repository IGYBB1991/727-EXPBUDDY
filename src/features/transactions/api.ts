import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";

import type { TablesInsert, TablesUpdate } from "@/lib/database.types";
import { db, type Db } from "@/lib/supabase";
import { compareTransactions, matchesFilters, type Transaction, type TransactionFilters } from "./model";

export const PAGE_SIZE = 50;

export const transactionKeys = {
  all: ["transactions"] as const,
  lists: () => [...transactionKeys.all, "list"] as const,
  list: (filters: TransactionFilters) => [...transactionKeys.lists(), filters] as const,
  usage: ["category-usage"] as const,
};

type Page = { rows: Transaction[]; nextCursor: string | null };
type ListData = InfiniteData<Page, string | null>;

function applyFilters<
  Q extends {
    ilike: (c: string, v: string) => Q;
    eq: (c: string, v: string) => Q;
    gte: (c: string, v: string) => Q;
    lte: (c: string, v: string) => Q;
  },
>(query: Q, f: TransactionFilters): Q {
  let q = query;
  const search = f.search.trim();
  if (search) q = q.ilike("note", `%${search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
  if (f.categoryId) q = q.eq("category_id", f.categoryId);
  if (f.paymentMethodId) q = q.eq("payment_method_id", f.paymentMethodId);
  if (f.from) q = q.gte("txn_date", f.from);
  if (f.to) q = q.lte("txn_date", f.to);
  return q;
}

// One page of whole days, newest first. It takes up to PAGE_SIZE rows, then
// tops up the last day so a day's total is never split across two pages.
// `cursor` is the date the previous page ended on (exclusive).
export async function fetchTransactionPage(
  client: Db,
  filters: TransactionFilters,
  cursor: string | null,
): Promise<Page> {
  let first = applyFilters(client.from("transactions").select("*"), filters);
  if (cursor) first = first.lt("txn_date", cursor);
  const { data, error } = await first
    .order("txn_date", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE);
  if (error) throw error;
  if (data.length < PAGE_SIZE) return { rows: data, nextCursor: null };

  const lastDate = data[data.length - 1]!.txn_date;
  const { data: lastDay, error: dayError } = await applyFilters(
    client.from("transactions").select("*").eq("txn_date", lastDate),
    filters,
  )
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  if (dayError) throw dayError;
  return { rows: [...data.filter((t) => t.txn_date !== lastDate), ...lastDay], nextCursor: lastDate };
}

export function useTransactions(filters: TransactionFilters) {
  return useInfiniteQuery({
    queryKey: transactionKeys.list(filters),
    queryFn: ({ pageParam }) => fetchTransactionPage(db(), filters, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
  });
}

export function useCategoryUsage() {
  return useQuery({
    queryKey: transactionKeys.usage,
    queryFn: async () => {
      const { data, error } = await db().from("category_usage").select("category_id, use_count, last_used");
      if (error) throw error;
      return data;
    },
    staleTime: 5 * 60_000,
  });
}

// ---- Keeping every cached list in step with a change ----------------------

// Puts a new or edited transaction into each cached list it belongs in, at
// the right place, and takes it out of lists it no longer matches.
function upsertEverywhere(qc: QueryClient, txn: Transaction) {
  for (const [key, data] of qc.getQueriesData<ListData>({ queryKey: transactionKeys.lists() })) {
    if (!data) continue;
    const filters = key[2] as TransactionFilters;
    const pages = data.pages.map((p) => ({ ...p, rows: p.rows.filter((r) => r.id !== txn.id) }));
    if (matchesFilters(txn, filters)) {
      // The page whose date range covers it; anything older than every loaded
      // page will appear when the user scrolls there.
      const index = pages.findIndex((p) => p.nextCursor === null || txn.txn_date >= p.nextCursor);
      if (index !== -1)
        pages[index] = { ...pages[index]!, rows: [...pages[index]!.rows, txn].sort(compareTransactions) };
    }
    qc.setQueryData<ListData>(key, { ...data, pages });
  }
}

function removeEverywhere(qc: QueryClient, id: string) {
  qc.setQueriesData<ListData>({ queryKey: transactionKeys.lists() }, (data) =>
    data
      ? { ...data, pages: data.pages.map((p) => ({ ...p, rows: p.rows.filter((r) => r.id !== id) })) }
      : data,
  );
}

async function snapshot(qc: QueryClient) {
  await qc.cancelQueries({ queryKey: transactionKeys.all });
  return qc.getQueriesData<ListData>({ queryKey: transactionKeys.lists() });
}

function restore(qc: QueryClient, saved: Array<[readonly unknown[], ListData | undefined]> | undefined) {
  for (const [key, data] of saved ?? []) qc.setQueryData(key, data);
}

function settle(qc: QueryClient) {
  return qc.invalidateQueries({ queryKey: transactionKeys.all });
}

export type NewTransaction = Pick<
  TablesInsert<"transactions">,
  "id" | "category_id" | "payment_method_id" | "txn_date" | "amount" | "note"
> & { id: string };

export function useAddTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: NewTransaction) => {
      const { data, error } = await db().from("transactions").insert(input).select().single();
      if (error) throw error;
      return data;
    },
    onMutate: async (input) => {
      const saved = await snapshot(qc);
      const now = new Date().toISOString();
      upsertEverywhere(qc, {
        user_id: "",
        recurring_rule_id: null,
        created_at: now,
        updated_at: now,
        payment_method_id: null,
        note: null,
        ...input,
      } as Transaction);
      return { saved };
    },
    onError: (_e, _v, ctx) => restore(qc, ctx?.saved),
    onSettled: () => settle(qc),
  });
}

export function useUpdateTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      changes,
    }: {
      id: string;
      changes: TablesUpdate<"transactions">;
      previous: Transaction;
    }) => {
      const { data, error } = await db().from("transactions").update(changes).eq("id", id).select().single();
      if (error) throw error;
      return data;
    },
    onMutate: async ({ changes, previous }) => {
      const saved = await snapshot(qc);
      upsertEverywhere(qc, { ...previous, ...changes } as Transaction);
      return { saved };
    },
    onError: (_e, _v, ctx) => restore(qc, ctx?.saved),
    onSettled: () => settle(qc),
  });
}

export function useDeleteTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db().from("transactions").delete().eq("id", id);
      if (error) throw error;
    },
    onMutate: async (id) => {
      const saved = await snapshot(qc);
      removeEverywhere(qc, id);
      return { saved };
    },
    onError: (_e, _v, ctx) => restore(qc, ctx?.saved),
    onSettled: () => settle(qc),
  });
}
