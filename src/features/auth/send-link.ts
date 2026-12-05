import type { Db } from "@/lib/supabase";

import type { SendLink } from "./sign-in-page";

// Emails a magic link that brings the user back to this site.
export function makeSendLink(client: Db): SendLink {
  return async (email) => {
    const { error } = await client.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin },
    });
    if (!error) return { error: null };
    if (error.status === 429) return { error: "Too many emails sent. Please wait a minute and try again." };
    return { error: "We couldn't send the link. Please check the address and try again." };
  };
}
