import { expect, test } from "@playwright/test";

// Needs the local Supabase. The secret key is the local development one that
// `supabase status` prints (never a real project's key); it's used only to
// make the sign-in link, so the test doesn't have to read an inbox.
const SUPABASE_URL = process.env.E2E_SUPABASE_URL ?? "http://127.0.0.1:54321";
const SECRET_KEY = process.env.E2E_SUPABASE_SECRET_KEY ?? "";

async function magicLink(email: string, redirectTo: string): Promise<string> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/generate_link`, {
    method: "POST",
    headers: {
      apikey: SECRET_KEY,
      Authorization: `Bearer ${SECRET_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ type: "magiclink", email, redirect_to: redirectTo }),
  });
  if (!res.ok) throw new Error(`generate_link failed: ${res.status} ${await res.text()}`);
  return ((await res.json()) as { action_link: string }).action_link;
}

test("sign in, add an expense and see it on Home", async ({ page, baseURL }) => {
  test.skip(!SECRET_KEY, "Set E2E_SUPABASE_SECRET_KEY to the local Supabase secret key");
  const email = `smoke-${Date.now()}@example.com`;

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sign in to ExpBuddy" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByText("Check your email")).toBeVisible();

  await page.goto(await magicLink(email, baseURL!));
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
  await expect(page.getByText("Nothing spent this month yet")).toBeVisible();

  // Quick add
  await page.getByRole("button", { name: "Add expense" }).click();
  await page.getByLabel("Amount").fill("12.50");
  await page.getByRole("radio", { name: /Groceries/ }).click();
  await page.getByLabel("Note").fill("Smoke test shop");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved S$12.50 · Groceries", { exact: true })).toBeVisible();

  // Home shows it, in the total and in the latest list
  await expect(page.getByText("S$12.50").first()).toBeVisible();
  await expect(page.getByText("Smoke test shop")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Smoke test shop")).toBeVisible();

  // Every tab opens
  const tabs = page.getByRole("navigation", { name: "Main" });
  for (const name of ["Transactions", "Budgets", "Recurring", "Settings"]) {
    await tabs.getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  }
});
