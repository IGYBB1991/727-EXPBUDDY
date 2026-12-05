import type { Db } from "@/lib/supabase";

import type { SendLink } from "./sign-in-page";

type AuthErrorLike = { status?: number; code?: string; message?: string; name?: string };

// Turns Supabase's reason into something a person can act on. The raw
// reason is also logged to the browser console for troubleshooting.
export function sendLinkErrorMessage(error: AuthErrorLike): string {
  const code = error.code ?? "";
  const message = (error.message ?? "").toLowerCase();
  if (error.status === 429 || code.includes("rate_limit")) {
    return "Too many emails sent. Please wait a few minutes and try again.";
  }
  if (code === "signup_disabled" || code === "otp_disabled" || message.includes("signups not allowed")) {
    return 'This email doesn\'t have an account yet, and new sign-ups are turned off. Turn on "Allow new users to sign up" in Supabase to create it.';
  }
  if (code === "email_address_not_authorized" || message.includes("not authorized")) {
    return "Supabase's built-in email only sends to members of your Supabase team. Use that email, or set up your own email sender in Supabase.";
  }
  if (code === "email_address_invalid" || code === "validation_failed") {
    return "That email address doesn't look right. Please check it and try again.";
  }
  if (error.status === 401 || message.includes("invalid api key")) {
    return "The app's Supabase key is wrong. Check VITE_SUPABASE_ANON_KEY in Vercel and redeploy.";
  }
  if (error.status === 0 || error.name === "AuthRetryableFetchError" || message.includes("failed to fetch")) {
    return "Couldn't reach the server. Check your connection, or check VITE_SUPABASE_URL in Vercel.";
  }
  return `We couldn't send the link (${error.message || code || "unknown error"}). Please try again.`;
}

// Emails a magic link that brings the user back to this site.
export function makeSendLink(client: Db): SendLink {
  return async (email) => {
    const { error } = await client.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin },
    });
    if (!error) return { error: null };
    console.error("Sign-in link failed:", error);
    return { error: sendLinkErrorMessage(error) };
  };
}
