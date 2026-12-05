import { LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useCategories, usePaymentMethods } from "@/features/categories/api";
import { CategoryList } from "@/features/categories/category-list";

// Phase 1 home: proves sign-in works and the default categories arrived.
// The real dashboard replaces this in Phase 3.
export function HomePage({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const categories = useCategories();
  const methods = usePaymentMethods();

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-4">
      <header className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold">ExpBuddy</h1>
          <p className="text-muted-foreground truncate text-sm">Signed in as {email}</p>
        </div>
        <Button variant="outline" onClick={onSignOut}>
          <LogOut aria-hidden />
          Sign out
        </Button>
      </header>

      {(categories.isError || methods.isError) && (
        <p role="alert" className="text-destructive text-sm">
          Couldn&apos;t load your data. Please refresh the page.
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Your categories</CardTitle>
          <CardDescription>
            Set up automatically for your account. You&apos;ll be able to edit them soon.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CategoryList categories={categories.data} loading={categories.isPending} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Payment methods</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm">
            {methods.data
              ?.filter((m) => !m.archived)
              .map((m) => m.name)
              .join(" · ") ?? "Loading…"}
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
