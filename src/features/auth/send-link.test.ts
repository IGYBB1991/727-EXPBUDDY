import { sendLinkErrorMessage } from "./send-link";

describe("sendLinkErrorMessage", () => {
  it("explains the common reasons", () => {
    expect(sendLinkErrorMessage({ status: 429, code: "over_email_send_rate_limit" })).toMatch(
      /Too many emails/,
    );
    expect(
      sendLinkErrorMessage({ status: 422, code: "signup_disabled", message: "Signups not allowed for otp" }),
    ).toMatch(/sign-ups are turned off/);
    expect(sendLinkErrorMessage({ status: 400, code: "email_address_not_authorized" })).toMatch(
      /Supabase team/,
    );
    expect(sendLinkErrorMessage({ status: 400, code: "email_address_invalid" })).toMatch(
      /doesn't look right/,
    );
    expect(sendLinkErrorMessage({ status: 401, message: "Invalid API key" })).toMatch(
      /VITE_SUPABASE_ANON_KEY/,
    );
    expect(
      sendLinkErrorMessage({ status: 0, name: "AuthRetryableFetchError", message: "Failed to fetch" }),
    ).toMatch(/VITE_SUPABASE_URL/);
  });

  it("shows Supabase's own words for anything else", () => {
    expect(sendLinkErrorMessage({ status: 500, message: "Error sending magic link email" })).toBe(
      "We couldn't send the link (Error sending magic link email). Please try again.",
    );
  });
});
