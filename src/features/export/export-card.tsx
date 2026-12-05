import { Download, Loader2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { useCategories, usePaymentMethods } from "@/features/categories/api";
import type { Transaction } from "@/features/transactions/model";
import { todayInSingapore } from "@/lib/format";
import { db } from "@/lib/supabase";
import { exportFileName, toCsv } from "./csv";

const BATCH = 1000;

async function fetchAll(from: string, to: string): Promise<Transaction[]> {
  const rows: Transaction[] = [];
  for (let offset = 0; ; offset += BATCH) {
    let q = db().from("transactions").select("*");
    if (from) q = q.gte("txn_date", from);
    if (to) q = q.lte("txn_date", to);
    const { data, error } = await q
      .order("txn_date")
      .order("created_at")
      .order("id")
      .range(offset, offset + BATCH - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < BATCH) return rows;
  }
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ExportCard() {
  const categories = useCategories();
  const methods = usePaymentMethods();
  const toast = useToast();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const badRange = from !== "" && to !== "" && to < from;

  async function run() {
    setBusy(true);
    try {
      const rows = await fetchAll(from, to);
      if (rows.length === 0) {
        toast({ message: "No expenses in that range, so there's nothing to export." });
        return;
      }
      download(
        exportFileName(todayInSingapore(), from, to),
        toCsv(rows, categories.data ?? [], methods.data ?? []),
      );
      toast({ message: `Exported ${rows.length} expense${rows.length === 1 ? "" : "s"}` });
    } catch {
      toast({ message: "Couldn't export. Check your connection and try again.", tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Export</CardTitle>
        <CardDescription>
          Download your expenses as a CSV file for Excel or Google Sheets. Leave the dates empty for
          everything.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor="export-from">From</Label>
            <Input id="export-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="export-to">To</Label>
            <Input
              id="export-to"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              aria-invalid={badRange ? true : undefined}
              aria-describedby={badRange ? "export-range-error" : undefined}
            />
          </div>
        </div>
        {badRange && (
          <p id="export-range-error" className="text-destructive text-sm">
            "To" can't be before "From".
          </p>
        )}
        <Button variant="outline" className="self-start" disabled={busy || badRange} onClick={run}>
          {busy ? <Loader2 aria-hidden className="animate-spin" /> : <Download aria-hidden />}
          Export CSV
        </Button>
      </CardContent>
    </Card>
  );
}
