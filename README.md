# Spend: expense & budget tracker

A mobile-first web app for logging spending in seconds and seeing, at a glance,
how much you've spent this month, how much is left, and whether you're on track.
Singapore dollars, Singapore time.

Built with React, Vite, Tailwind and Supabase, hosted on Vercel. It's being
built in phases (see the spec); this is **Phase 0: setup**, so the app only
shows a "setup is working" page for now.

---

## Put it online (about 15 minutes, once)

### 1. Supabase (database and login)

1. Go to [supabase.com](https://supabase.com) and click **New project**. Pick the
   **Singapore** region. (An old project from the previous version of this app
   can be deleted; the new app uses different tables.)
2. Open **Project Settings → API** and copy:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon / publishable key** → `VITE_SUPABASE_ANON_KEY`

   Never copy the **service_role / secret** key into the app or Vercel. It's only
   used later inside Supabase itself.

Tables and login settings are added in Phase 1.

### 2. Vercel (hosting)

1. Go to [vercel.com](https://vercel.com), sign in with GitHub, and click
   **Add New → Project**. Import `727-EXPBUDDY`.
2. Vercel detects **Vite** by itself. Open **Environment Variables** and add the
   two values from step 1.
3. Click **Deploy**. You get an address like `https://727-expbuddy.vercel.app`.

From then on, every merge into `main` goes live automatically, and every pull
request gets its own preview link.

### Checks

Every push runs the **CI** workflow on GitHub (the **Actions** tab): lint,
typecheck, tests and a build. A red ✗ on a pull request means something needs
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

Code is organised by feature under `src/features/<feature>/`. Shared UI pieces
live in `src/components/ui/`, helpers in `src/lib/`.

Only the public anon key is used in the browser. Row Level Security in the
database keeps each user's rows private.
