# Dormify

Management platform for multi-building rental properties: rooms, residents, rent invoicing,
maintenance tickets and meal plans.

- **App** — Next.js 16 (App Router) + TypeScript, Tailwind CSS v4, shadcn/ui
- **Backend** — Supabase (Postgres, Auth, RLS)
- **Database** — migrations and seed data live in `supabase/` (see `supabase/README.md`)

## Local setup

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

Environment variables (from `.env.example`):

| Variable | Required | Used by |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | browser and server Supabase clients |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | browser and server Supabase clients |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | server-only admin routes — never expose to the browser |

`lib/supabase/config.ts` treats the placeholder values from `.env.example` as
"not configured", so the app won't attempt requests until real values are set.

## Google sign-in

Sign in with Google goes through Supabase Auth. Google is not wired directly to
the app: no Google client secret is stored in this repository or read by the app.

```
Continue with Google
  → supabase.auth.signInWithOAuth({ provider: 'google' })
  → https://<project-ref>.supabase.co/auth/v1/authorize
  → Google consent screen
  → https://<project-ref>.supabase.co/auth/v1/callback   (Supabase, not this app)
  → https://<your-app>/auth/callback?code=…              (app/auth/callback/route.ts)
  → session cookie + redirect to the user's dashboard
```

The only variables the app reads are the two `NEXT_PUBLIC_SUPABASE_*` values
above — adding Google needs no new environment variables. Supabase holds the
Google client ID and secret, and the browser only ever sees the project's
`/auth/v1/authorize` URL.

### 1. Google Cloud console

Create an OAuth client of type **Web application** in
[Google Cloud console → Credentials](https://console.cloud.google.com/apis/credentials).

- **Authorized JavaScript origins**
  - `http://localhost:3000`
  - `https://your-production-domain.com`
- **Authorized redirect URIs** — this is Supabase's callback, **not** the app's:
  - `https://<project-ref>.supabase.co/auth/v1/callback`

Copy the client ID and client secret for the next step.

### 2. Supabase dashboard

**Authentication → Providers → Google** — enable it and paste the client ID and
client secret from step 1.

**Authentication → URL Configuration**

- **Site URL**: `https://your-production-domain.com`
- **Redirect URLs** — add the app callback for every environment that can start
  an OAuth flow. The button sends `redirectTo: ${window.location.origin}/auth/callback`,
  so an origin missing from this list comes back as a redirect error:

  | Environment | Redirect URL to allowlist |
  | --- | --- |
  | Local | `http://localhost:3000/auth/callback` |
  | Local on another port | `http://localhost:<port>/auth/callback` |
  | Preview deploys | `https://*-<team>.vercel.app/auth/callback` |
  | Production | `https://your-production-domain.com/auth/callback` |

### 3. Verify

1. Run the app with real Supabase values in `.env.local`.
2. Open `/login` (or `/signup`) and click **Continue with Google**.
3. The button shows "Redirecting to Google…", then Google's consent screen.
4. After consent you land on `/auth/callback`, which exchanges the code for a
   session and redirects by role: tenants to `/dashboard/tenants`, chefs to
   `/dashboard/chef`, admins to `/dashboard/<plan tier>`.
5. A failed exchange redirects to `/login?error=auth_callback_failed`, which the
   sign-in page shows as an error alert.

### Notes

- Password recovery links use the same route with `?next=/reset`
  (`app/(auth)/forgot/page.tsx`); `/auth/callback` honours `next` only when it is
  a same-origin path, so it can't be used as an open redirect.
- Google sign-in creates the Supabase auth user but not a `profiles`, `dorms` or
  `subscriptions` row — email sign-up provisions those, OAuth does not yet. A new
  Google account therefore lands on `/dashboard/normal` with no property attached.
