import type { Db } from "@/lib/supabase";
import { fetchTransactionPage, PAGE_SIZE } from "./api";
import { compareTransactions, NO_FILTERS, type Transaction } from "./model";

// A minimal stand-in for the Supabase query builder over an in-memory table.
function fakeClient(rows: Transaction[]): Db {
  return {
    from: () => {
      let result = [...rows];
      let limit = Infinity;
      const q = {
        select: () => q,
        eq: (c: keyof Transaction, v: string) => ((result = result.filter((r) => r[c] === v)), q),
        lt: (c: keyof Transaction, v: string) => ((result = result.filter((r) => String(r[c]) < v)), q),
        gte: (c: keyof Transaction, v: string) => ((result = result.filter((r) => String(r[c]) >= v)), q),
        lte: (c: keyof Transaction, v: string) => ((result = result.filter((r) => String(r[c]) <= v)), q),
        ilike: () => q,
        order: () => q,
        limit: (n: number) => ((limit = n), q),
        then: (resolve: (v: { data: Transaction[]; error: null }) => void) =>
          resolve({ data: result.sort(compareTransactions).slice(0, limit), error: null }),
      };
      return q;
    },
  } as unknown as Db;
}

function makeRows(perDay: Record<string, number>): Transaction[] {
  return Object.entries(perDay).flatMap(([date, n]) =>
    Array.from({ length: n }, (_, i) => ({
      id: `${date}-${String(i).padStart(3, "0")}`,
      user_id: "u",
      category_id: "c",
      payment_method_id: null,
      txn_date: date,
      amount: 1,
      note: null,
      recurring_rule_id: null,
      created_at: `${date}T00:00:${String(i % 60).padStart(2, "0")}Z`,
      updated_at: "",
    })),
  );
}

describe("fetchTransactionPage", () => {
  it("never splits a day across pages, so daily totals are complete", async () => {
    // 45 rows on the 5th, then 20 on the 4th: the first 50 rows end mid-day.
    const client = fakeClient(makeRows({ "2026-12-05": 45, "2026-12-04": 20, "2026-12-03": 3 }));
    const first = await fetchTransactionPage(client, NO_FILTERS, null);
    expect(first.rows.filter((r) => r.txn_date === "2026-12-04")).toHaveLength(20);
    expect(first.nextCursor).toBe("2026-12-04");
    const second = await fetchTransactionPage(client, NO_FILTERS, first.nextCursor);
    expect(second.rows.map((r) => r.txn_date)).toEqual(["2026-12-03", "2026-12-03", "2026-12-03"]);
    expect(second.nextCursor).toBeNull();
  });

  it("handles a single day with more rows than a page", async () => {
    const client = fakeClient(makeRows({ "2026-12-05": PAGE_SIZE + 10, "2026-12-01": 1 }));
    const first = await fetchTransactionPage(client, NO_FILTERS, null);
    expect(first.rows).toHaveLength(PAGE_SIZE + 10);
    const second = await fetchTransactionPage(client, NO_FILTERS, first.nextCursor);
    expect(second.rows).toHaveLength(1);
  });

  it("stops when there are fewer rows than a page", async () => {
    const page = await fetchTransactionPage(fakeClient(makeRows({ "2026-12-05": 3 })), NO_FILTERS, null);
    expect(page.rows).toHaveLength(3);
    expect(page.nextCursor).toBeNull();
  });
});
