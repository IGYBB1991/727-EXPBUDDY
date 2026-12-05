import {
  CalendarClock,
  Home,
  ListOrdered,
  LogOut,
  Plus,
  Settings,
  Wallet,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { useSyncExternalStore, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { useExpenseSheet } from "@/features/transactions/expense-sheet";
import { cn } from "@/lib/utils";
import { Link, useRoute, type Route } from "./router";

const NAV: Array<{ to: Route; label: string; icon: LucideIcon }> = [
  { to: "/", label: "Home", icon: Home },
  { to: "/transactions", label: "Transactions", icon: ListOrdered },
  { to: "/budgets", label: "Budgets", icon: Wallet },
  { to: "/recurring", label: "Recurring", icon: CalendarClock },
  { to: "/settings", label: "Settings", icon: Settings },
];

// Bottom tabs on phones, a sidebar on larger screens, and the "+" button on
// every screen.
export function AppShell({
  children,
  email,
  onSignOut,
}: {
  children: ReactNode;
  email: string;
  onSignOut: () => void;
}) {
  const route = useRoute();
  const sheet = useExpenseSheet();

  return (
    <div className="min-h-dvh md:flex">
      <aside className="bg-card sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r p-4 md:flex">
        <p className="mb-6 px-3 text-lg font-semibold">ExpBuddy</p>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {NAV.map((item) => (
            <NavLink key={item.to} item={item} active={route === item.to} variant="side" />
          ))}
        </nav>
        <Button className="mt-6" onClick={sheet.openAdd}>
          <Plus aria-hidden /> Add expense
        </Button>
        <div className="mt-auto flex flex-col gap-2 px-3 text-sm">
          <p className="text-muted-foreground truncate" title={email}>
            {email}
          </p>
          <Button variant="ghost" className="justify-start px-0" onClick={onSignOut}>
            <LogOut aria-hidden /> Sign out
          </Button>
        </div>
      </aside>

      <main className="mx-auto w-full max-w-3xl px-4 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:px-8 md:pt-8 md:pb-12">
        <OfflineBanner />
        {children}
      </main>

      <button
        type="button"
        onClick={sheet.openAdd}
        aria-label="Add expense"
        className="bg-primary text-primary-foreground focus-visible:ring-ring/50 fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 flex size-14 items-center justify-center rounded-full shadow-lg focus-visible:ring-[3px] focus-visible:outline-none active:scale-95 md:hidden"
      >
        <Plus className="size-7" aria-hidden />
      </button>

      <nav
        aria-label="Main"
        className="bg-card/95 fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        {NAV.map((item) => (
          <NavLink key={item.to} item={item} active={route === item.to} variant="tab" />
        ))}
      </nav>
    </div>
  );
}

function NavLink({
  item,
  active,
  variant,
}: {
  item: (typeof NAV)[number];
  active: boolean;
  variant: "side" | "tab";
}) {
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      aria-current={active ? "page" : undefined}
      className={cn(
        "focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:outline-none",
        variant === "side"
          ? cn(
              "flex h-11 items-center gap-3 rounded-md px-3 text-sm font-medium",
              active
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )
          : cn(
              "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
              active ? "text-primary" : "text-muted-foreground",
            ),
      )}
    >
      <Icon aria-hidden className="size-5" />
      {item.label}
    </Link>
  );
}

function subscribeOnline(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/** Explains why nothing loads or saves while the phone has no connection. */
function OfflineBanner() {
  const online = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
  if (online) return null;
  return (
    <p role="status" className="bg-muted mb-4 flex items-start gap-2 rounded-lg border p-3 text-sm">
      <WifiOff aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>
        You're offline. New expenses and changes need a connection. ExpBuddy picks up again as soon as you're
        back online.
      </span>
    </p>
  );
}
