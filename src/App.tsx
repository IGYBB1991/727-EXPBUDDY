import { useQueryClient } from "@tanstack/react-query";
import { CircleAlert } from "lucide-react";
import { useMemo } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { makeSendLink } from "@/features/auth/send-link";
import { SignInPage } from "@/features/auth/sign-in-page";
import { useSession } from "@/features/auth/use-session";
import { HomePage } from "@/features/home/home-page";
import type { Db } from "@/lib/supabase";

export function App({ client }: { client: Db | null }) {
  if (!client) return <MissingSettings />;
  return <SignedInGate client={client} />;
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

  return (
    <HomePage
      email={session.session.user.email ?? ""}
      onSignOut={async () => {
        await client.auth.signOut();
        // Forget the previous user's data.
        queryClient.clear();
      }}
    />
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
