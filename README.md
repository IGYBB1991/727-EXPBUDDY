# ExpBuddy: expense & budget tracker

A mobile-first web app for logging spending in seconds and seeing, at a glance,
how much you've spent this month, how much is left, and whether you're on track.
Singapore dollars, Singapore time.

Built with React, Vite, Tailwind and Supabase, hosted on Vercel. It's being
built in phases (see the spec), and all five are done.
You can sign in with an emailed link, add expenses in a few taps, find and edit them, and manage your categories and payment methods.
You can also set a monthly budget per category (with optional rollover) and see this month's spending, what's left, a daily allowance and a comparison with last month on the Home screen.

It installs on your phone like an app: open it in Safari (iPhone: Share → **Add to Home Screen**) or Chrome (Android: menu → **Install app**). The installed icon has an "Add expense" shortcut on Android. Settings has your name, a Light / Dark / System switch, and **Export CSV** for Excel or Google Sheets.

How budgets work:

- A budget applies from the month you set it until you change it. Changing it in a later month doesn't touch earlier months.
- Bars are green under 80%, amber from 80% to 100%, and red over 100%, always with the words "On track", "Close to limit" or "Over budget".
- The daily allowance is what's left divided by the days left in the month, counting today.
- With rollover on, what's left at the end of a month is added to the next month, and an overspend is taken off it. Rollover looks back at most 12 months.
- The overall total on Home and Budgets counts only categories that have a budget. Spending in other categories is shown separately, so it can't make you look over budget.

How recurring expenses work:

- Repeat weekly, monthly, yearly, or every N days or months, from a start date until an optional end date. A monthly one on the 31st goes on the last day of shorter months (28 Feb, then 31 Mar).
- "Add it automatically" ones are added by a job that runs every night. "Remind me" ones show on Home and Recurring with **Add it** and **Skip**.
- A rule never adds the same date twice, however often the job runs. If the job misses a night, the next run catches up.
- A start date in the past doesn't add old expenses: it starts from the next due date. Resuming a paused rule starts from today.
- Editing a rule only changes future expenses. Deleting it keeps the expenses it already added.

---

## Put it online (about 20 minutes, once)

### 1. Supabase (database and login)

1. Go to [supabase.com](https://supabase.com) and click **New project**. Pick the
   **Singapore** region. (An old project from the previous version of this app
   can be deleted; the new app uses different tables.)
2. Open **Project Settings → API** and copy:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon / publishable key** → `VITE_SUPABASE_ANON_KEY`

   Never copy the **service_role / secret** key into the app or Vercel. It's only
   used later inside Supabase itself.

### 2. Vercel (hosting)

1. Go to [vercel.com](https://vercel.com), sign in with GitHub, and click
   **Add New → Project**. Import `727-EXPBUDDY`.
2. Vercel detects **Vite** by itself. Open **Environment Variables** and add the
   two values from step 1.
3. Click **Deploy**. You get an address like `https://727-expbuddy.vercel.app`.

From then on, every merge into `main` goes live automatically, and every pull
request gets its own preview link.

### 3. Supabase sign-in settings

1. Open **Authentication → URL Configuration** and set **Site URL** to your
   Vercel address. Add the same address under **Redirect URLs**.
2. Optional: open **Authentication → Emails** if you'd like to change the wording of the
   sign-in email. Supabase's built-in email only sends to people on your
   Supabase team and a few emails an hour, which is fine for one person.

### 4. Let GitHub set up the database for you

The tables live in `supabase/migrations`. A GitHub workflow applies any new
ones to your Supabase project each time `main` changes, once it has three
secrets. In GitHub open **Settings → Secrets and variables → Actions → New
repository secret** and add:

| Name                    | Where to find it                                                                                                |
| ----------------------- | --------------------------------------------------------------------------------------------------------------- |
| `SUPABASE_PROJECT_REF`  | The part of your Project URL before `.supabase.co`, e.g. `abcdxyz`                                              |
| `SUPABASE_DB_PASSWORD`  | The database password you chose when creating the project                                                       |
| `SUPABASE_ACCESS_TOKEN` | [supabase.com/dashboard/account/tokens](https://supabase.com/dashboard/account/tokens) → **Generate new token** |
| `CRON_SECRET`           | Any long random text you make up (a password generator is fine). It lets the nightly job add recurring expenses |

Then open **Actions → Migrate database → Run workflow** once. After that it runs
by itself. To check it worked, open **Table Editor** in Supabase: you should see
`categories`, `transactions` and the other tables. The workflow also uploads the
`post-recurring` Edge Function, which you'll see under **Edge Functions**.

**Recurring expenses (once):** every night at 00:05 Singapore time the database
calls `post-recurring` to add the recurring expenses that are due. It needs to
know your project's address and the same `CRON_SECRET`. In Supabase open
**SQL Editor**, paste this with your own values, and press **Run**:

```sql
select vault.create_secret('https://YOUR-PROJECT-REF.supabase.co', 'project_url');
select vault.create_secret('THE SAME TEXT AS YOUR CRON_SECRET', 'cron_secret');
```

Until this is done, recurring expenses still work in the app (anything due on
the day you save it is added straight away, and "remind me" ones always work),
but automatic ones won't be added overnight.

### 5. First sign-in

Open your Vercel address, enter your email and tap **Email me a sign-in link**.
Open the email and tap the link. Your 14 default categories should appear.

Then, so strangers can't create accounts on your project, open
**Authentication → Sign In / Providers** in Supabase and turn off
**Allow new users to sign up**. You can still sign in.

### Checks

Every push runs the **CI** workflow on GitHub (the **Actions** tab): lint,
typecheck, tests, a build, and the database security tests against a fresh
local Supabase. A red ✗ on a pull request means something needs
fixing before merging.

---

## For developers

```bash
cp .env.example .env.local   # fill in the two Supabase values
npm install
npm run dev                  # http://localhost:5173
npm test                     # Vitest
npm run typecheck
npm run lint                 # ESLint (npm run format to fix formatting)
npm run build
```

Local database (needs Docker):

```bash
npm run db:start             # local Supabase; prints the local URL and anon key for .env.local
npm run db:reset             # re-applies every migration from scratch
npm run db:test              # Row Level Security tests in supabase/tests
npm run db:types             # regenerates src/lib/database.types.ts after a schema change
```

Smoke test (Playwright, with the local Supabase running and `.env.local` pointing at it):

```bash
E2E_SUPABASE_SECRET_KEY=<SECRET_KEY from `npx supabase status`> npm run e2e
```

It builds the app, signs in with a magic link, adds an expense and opens every
tab. CI runs it on every pull request.

Every schema change is a new file in `supabase/migrations/`. Never edit one
that has already been applied.

Code is organised by feature under `src/features/<feature>/`. Shared UI pieces
live in `src/components/ui/`, helpers in `src/lib/`.

Only the public anon key is used in the browser. Row Level Security in the
database keeps each user's rows private.
