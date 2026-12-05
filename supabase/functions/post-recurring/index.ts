// Adds the recurring expenses that are due. Called once a day by pg_cron
// (see the recurring_job migration). Safe to call any number of times: the
// database allows only one expense per rule per date, and each rule's next
// date only ever moves forward.
//
// Secrets: CRON_SECRET (set with `supabase secrets set`, must match the
// cron_secret in Vault). SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are
// provided by Supabase; the service role key never leaves this function.
// It talks to the database's REST API with plain fetch, so it has no
// dependencies to download.
import { dueOccurrences, todayIn, type Schedule } from "../_shared/schedule.ts";

type Rule = Schedule & {
  id: string;
  user_id: string;
  amount: number;
  category_id: string;
  payment_method_id: string | null;
  note: string | null;
  next_run_date: string;
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/** A tiny REST client using the service role key (bypasses Row Level Security). */
function rest(baseUrl: string, key: string) {
  const headers: Record<string, string> = { apikey: key, "Content-Type": "application/json" };
  // Legacy keys are JWTs and go in Authorization too; new sb_secret_ keys don't.
  if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`;
  return async <T>(path: string, init: RequestInit = {}): Promise<T> => {
    const res = await fetch(`${baseUrl}/rest/v1/${path}`, {
      ...init,
      headers: { ...headers, ...(init.headers as Record<string, string> | undefined) },
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${res.status} ${text}`);
    return (text ? JSON.parse(text) : null) as T;
  };
}

Deno.serve(async (req) => {
  const secret = Deno.env.get("CRON_SECRET");
  if (!secret || req.headers.get("x-cron-secret") !== secret) return json({ error: "unauthorized" }, 401);

  const call = rest(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const today = todayIn("Asia/Singapore");

  let rules: Rule[];
  try {
    rules = await call<Rule[]>(
      "recurring_rules?select=id,user_id,amount,category_id,payment_method_id,note,frequency,interval_n,start_date,end_date,next_run_date" +
        `&paused=is.false&mode=eq.auto&next_run_date=lte.${today}`,
    );
  } catch (e) {
    return json({ error: String(e) }, 500);
  }

  let posted = 0;
  const failures: Array<{ rule: string; error: string }> = [];

  for (const rule of rules) {
    try {
      const due = dueOccurrences(rule, rule.next_run_date, today);
      if (due.dates.length > 0) {
        const rows = due.dates.map((txn_date) => ({
          user_id: rule.user_id,
          category_id: rule.category_id,
          payment_method_id: rule.payment_method_id,
          amount: rule.amount,
          note: rule.note,
          txn_date,
          recurring_rule_id: rule.id,
        }));
        // Already-posted dates are skipped, never duplicated.
        const inserted = await call<unknown[]>(
          "transactions?on_conflict=recurring_rule_id,txn_date&select=id",
          {
            method: "POST",
            headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
            body: JSON.stringify(rows),
          },
        );
        posted += inserted.length;
      }
      if (due.next !== rule.next_run_date) {
        // Only move forward from the date we read, in case two runs overlap.
        await call(`recurring_rules?id=eq.${rule.id}&next_run_date=eq.${rule.next_run_date}`, {
          method: "PATCH",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ next_run_date: due.next }),
        });
      }
    } catch (e) {
      failures.push({ rule: rule.id, error: String(e) });
    }
  }

  return json({ today, rules: rules.length, posted, failures }, failures.length ? 500 : 200);
});
