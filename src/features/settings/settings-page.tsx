import { LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ManageCategories } from "@/features/categories/manage-categories";
import { ManagePaymentMethods } from "@/features/payment-methods/manage-payment-methods";

export function SettingsPage({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <ManageCategories />
      <ManagePaymentMethods />
      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted-foreground min-w-0 truncate text-sm">Signed in as {email}</p>
          <Button variant="outline" onClick={onSignOut}>
            <LogOut aria-hidden /> Sign out
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
