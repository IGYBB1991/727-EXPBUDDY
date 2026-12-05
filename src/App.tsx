import { CheckCircle2, CircleAlert } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatMoney, todayInSingapore } from "@/lib/format";

// Phase 0 placeholder: proves the app builds, deploys and can see its
// Supabase settings. Real screens arrive from Phase 1.
export function App({ supabaseConfigured }: { supabaseConfigured: boolean }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Spend</CardTitle>
          <CardDescription>Expense &amp; budget tracker. Setup is working.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <p className="text-4xl font-semibold tracking-tight tabular-nums">{formatMoney(1234.5)}</p>
          <p className="text-muted-foreground">Today is {formatDate(todayInSingapore())}</p>
          {supabaseConfigured ? (
            <p className="text-good flex items-center gap-2">
              <CheckCircle2 aria-hidden className="size-4" />
              Supabase settings found
            </p>
          ) : (
            <p className="text-over flex items-center gap-2">
              <CircleAlert aria-hidden className="size-4" />
              Supabase settings missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.
            </p>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
