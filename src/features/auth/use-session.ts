import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

import type { Db } from "@/lib/supabase";

export type SessionState =
  { status: "loading" } | { status: "signed-out" } | { status: "signed-in"; session: Session };

// Tracks whether someone is signed in. Supabase keeps the session in the
// browser and refreshes it, and finishes a magic-link sign-in from the URL.
export function useSession(client: Db): SessionState {
  const [state, setState] = useState<SessionState>({ status: "loading" });

  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      setState(session ? { status: "signed-in", session } : { status: "signed-out" });
    });
    return () => data.subscription.unsubscribe();
  }, [client]);

  return state;
}
