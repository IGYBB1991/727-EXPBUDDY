import { LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ManageCategories } from "@/features/categories/manage-categories";
import { ExportCard } from "@/features/export/export-card";
import { ManagePaymentMethods } from "@/features/payment-methods/manage-payment-methods";
import { ProfileCard } from "@/features/profile/profile-card";
import { AppearanceCard } from "./appearance-card";

export function SettingsPage({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <ProfileCard email={email} />
      <AppearanceCard />
      <ManageCategories />
      <ManagePaymentMethods />
      <ExportCard />
      <Card>
        <CardHeader>
          <CardTitle>Sign out</CardTitle>
        </CardHeader>
        <CardContent>
          <Button variant="outline" onClick={onSignOut}>
            <LogOut aria-hidden /> Sign out of ExpBuddy
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
