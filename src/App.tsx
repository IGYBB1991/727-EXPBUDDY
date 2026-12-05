import { useQueryClient } from "@tanstack/react-query";
import { CircleAlert } from "lucide-react";
import { lazy, Suspense, useMemo } from "react";

import { AppShell } from "@/app/app-shell";
import { useRoute } from "@/app/router";
import { Skeleton } from "@/components/ui/skeleton";
import { ToastProvider } from "@/components/ui/toast";
import { makeSendLink } from "@/features/auth/send-link";
import { SignInPage } from "@/features/auth/sign-in-page";
import { useSession } from "@/features/auth/use-session";
import { HomePage } from "@/features/home/home-page";
import { ExpenseSheetProvider } from "@/features/transactions/expense-sheet";
import type { Db } from "@/lib/supabase";

// Each screen except Home loads when first opened, so the app starts faster.
const TransactionsPage = lazy(() =>
  import("@/features/transactions/transactions-page").then((m) => ({ default: m.TransactionsPage })),
);
const BudgetsPage = lazy(() =>
  import("@/features/budgets/budgets-page").then((m) => ({ default: m.BudgetsPage })),
);
const RecurringPage = lazy(() =>
  import("@/features/recurring/recurring-page").then((m) => ({ default: m.RecurringPage })),
);
const SettingsPage = lazy(() =>
  import("@/features/settings/settings-page").then((m) => ({ default: m.SettingsPage })),
);

export function App({ client }: { client: Db | null }) {
  if (!client) return <MissingSettings />;
  return (
    <ToastProvider>
      <SignedInGate client={client} />
    </ToastProvider>
  );
}

function SignedInGate({ client }: { client: Db }) {
  const session = useSession(client);
  const queryClient = useQueryClient();
  const sendLink = useMemo(() => makeSendLink(client), [client]);

  if (session.status === "loading") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-4" aria-busy="true">
        <Skeleton className="h-12" />
        <Skeleton className="h-64" />
      </main>
    );
  }
  if (session.status === "signed-out") return <SignInPage sendLink={sendLink} />;

  const email = session.session.user.email ?? "";
  const signOut = async () => {
    await client.auth.signOut();
    // Forget the previous user's data.
    queryClient.clear();
  };

  return (
    <ExpenseSheetProvider>
      <AppShell email={email} onSignOut={signOut}>
        <Suspense fallback={<ScreenSkeleton />}>
          <Screen email={email} onSignOut={signOut} />
        </Suspense>
      </AppShell>
    </ExpenseSheetProvider>
  );
}

function Screen({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const route = useRoute();
  switch (route) {
    case "/transactions":
      return <TransactionsPage />;
    case "/budgets":
      return <BudgetsPage />;
    case "/recurring":
      return <RecurringPage />;
    case "/settings":
      return <SettingsPage email={email} onSignOut={onSignOut} />;
    default:
      return <HomePage />;
  }
}

function ScreenSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-40" />
      <Skeleton className="h-64" />
    </div>
  );
}

function MissingSettings() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center p-4">
      <p className="bg-card flex items-start gap-2 rounded-lg border p-4 text-sm">
        <CircleAlert aria-hidden className="text-over mt-0.5 size-4 shrink-0" />
        <span>
          Supabase settings are missing. Set <code>VITE_SUPABASE_URL</code> and{" "}
          <code>VITE_SUPABASE_ANON_KEY</code> (see the README).
        </span>
      </p>
    </main>
  );
}
