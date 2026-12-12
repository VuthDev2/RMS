# Architecture Overview

BONTOB is a Next.js App Router application backed by Neon Postgres and Neon Auth.

## Layering & Boundaries

1. **Presentation & Routing (`app/`, `components/`, `contexts/`, `hooks/`)**
   - `app/(marketing)/`: Public marketing routes.
   - `app/(auth)/`: Sign-in, sign-up, verification, and password reset (`authClient` from `@/lib/auth/client`).
   - `app/dashboard/`: Authenticated landlord workspace guarded by `proxy.ts` (`auth.middleware`) and server-side role/property scope resolution (`lib/auth/landlord.ts`).
   - `app/portal/[roomNumber]/`: Tokenized tenant portal verified via HMAC-signed links (`lib/portal/token.ts`).
   - `components/ui/`: Reusable Radix/shadcn primitives; feature modules live in `components/dashboard/`, `components/auth/`, `components/landing/`, and `components/portal/`.

2. **HTTP & Webhook Boundary (`app/api/`)**
   - Route handlers validate inputs, resolve landlord/property scope server-side (`lib/auth/landlord.ts`), and delegate business rules to `lib/`.
   - Cron endpoints (`/api/cron/billing`, `/api/cron/reminders`) require `Authorization: Bearer $CRON_SECRET`.
   - Payment webhooks (`/api/payments/webhook`, `/api/payments/telegram`) authenticate shared secrets with constant-time comparison (`lib/security/secure-compare.ts`).

3. **Domain & Data Layer (`lib/`)**
   - `lib/neon/db.ts`: Pooled `@neondatabase/serverless` Postgres client.
   - `lib/auth/`: Neon Auth client/server instances and landlord/staff authorization helpers.
   - `lib/billing/`: Rent proration, utility tariffs, invoice generation, line-item normalization, ledger status, and print reports.
   - `lib/tenancy/`: Deposits, lease renewal, and move-out settlement calculations.
   - `lib/payments/`: Payment recording, alerts, and PayWay payload parsing.
   - `lib/automation/`: Scheduled billing and daily arrears reminder digests.
   - `lib/i18n/`: English and Khmer translation dictionaries.

4. **Database Migrations (`migrations/`, `scripts/`)**
   - Additive SQL migrations (`001`–`010`) applied in order via `npm run migrate`.
   - `supabase/` is retained strictly as historical reference from the pre-Neon deployment and is not imported by application code.

## Verification

- Run `npm run check` (`typecheck` + `lint` + `vitest run`) before every commit.
- Unit tests under `tests/unit/` cover pure domain logic (billing, proration, tariffs, leases, settlement, PayWay parsing, portal tokens, and constant-time secret comparison).

