# RMS — Room Rental Management System

A multi-tenant platform for running residential rental properties end to end: rooms,
tenants, leases, rent invoicing, payments, expenses, utilities and maintenance — with a
self-service tenant portal.

[![CI](https://github.com/VuthDev2/RMS/actions/workflows/ci.yml/badge.svg)](https://github.com/VuthDev2/RMS/actions/workflows/ci.yml)
[![Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178c6)](https://www.typescriptlang.org)
[![Postgres](https://img.shields.io/badge/Postgres-Neon-00e599)](https://neon.tech)

---

## Table of contents

- [Overview](#overview)
- [Capabilities](#capabilities)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Database & migrations](#database--migrations)
- [Scripts](#scripts)
- [Testing & CI](#testing--ci)
- [Deployment](#deployment)
- [Security](#security)
- [Project structure](#project-structure)

## Overview

RMS gives a landlord or property operator a single workspace for every building they manage.
Owners see portfolio-wide revenue and occupancy; property managers work the day-to-day;
technicians receive maintenance assignments; tenants get a lightweight portal for their own
room, balance and repair requests.

The application is a single Next.js deployment: server-rendered pages, route handlers under
`app/api`, direct Postgres access on the server, and no separate backend service to operate.

## Capabilities

| Area | What it covers |
| --- | --- |
| **Portfolio** | Multiple properties with their own buildings, pricing and configuration |
| **Rooms** | Room inventory, capacity, occupancy status, rent and utility configuration |
| **Residents** | Tenant records, room assignment, move-in/move-out, contact and billing details |
| **Invoicing** | Rent and utility invoices per billing period, status tracking, PDF print reports |
| **Payments** | Append-only payment ledger with numbered receipts, void-with-reason, ABA PayWay webhook ingestion, outstanding-balance alerts |
| **Expenses** | Operating costs by category and property, feeding profitability reports |
| **Utilities** | Meter readings, consumption calculation and automatic utility invoicing |
| **Maintenance** | Tickets with priority, status workflow, technician assignment and history |
| **Reports** | Revenue, occupancy, expense and receivables summaries exportable for accounting |
| **Tenant portal** | Tokenised per-room portal for balances, invoices and maintenance requests |
| **Staff & access** | Invitations, role-based permissions and per-property scope for team members |
| **Localisation** | English and Khmer interface with persisted language preference |

## Architecture

```
Browser ──▶ Next.js App Router (RSC + client components)
              │
              ├─ app/api/*            route handlers (JSON APIs, webhooks)
              ├─ lib/auth/*           Neon Auth session + role guards
              ├─ lib/neon/db.ts       pooled Postgres client
              └─ lib/{payments,billing,portal-token,payway-parser,...}
                          │
                          ▼
                   Neon Postgres (Lakebase)  ◀── Neon Auth (managed Better Auth)
```

Key design points:

- **Server-first data access.** Route handlers and server components query Postgres directly;
  no client-side database keys are exposed.
- **Two identity surfaces.** Team members authenticate through Neon Auth; tenants reach their
  data through signed portal links that never require an account.
- **Scope-aware requests.** `/api/session/scope` resolves the caller's role and property scope,
  and every list endpoint filters by it.
- **Idempotent financial writes.** Payment alerts and webhook ingestion are keyed so retries
  cannot double-count money.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, React Server Components) |
| Language | TypeScript 5.7, strict |
| UI | React 19, Tailwind CSS v4, shadcn/ui on Radix primitives, lucide-react, Recharts |
| Database | Neon Postgres via `@neondatabase/serverless` |
| Auth | Neon Auth (managed Better Auth) |
| Validation | Zod |
| Payments | ABA PayWay webhook + Telegram bot alerts |
| Tooling | ESLint 9, Vitest, GitHub Actions |

## Getting started

**Prerequisites:** Node.js 22+, npm, and a Neon project (database + auth).

```bash
git clone https://github.com/VuthDev2/RMS.git
cd RMS
npm install

cp .env.example .env.local     # fill in the values (see below)
npm run migrate                # apply schema migrations
npm run dev                    # http://localhost:3000
```

The app refuses to start without `NEON_AUTH_BASE_URL` and `NEON_AUTH_COOKIE_SECRET`, so a
missing configuration fails fast instead of degrading silently.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Pooled Postgres connection string (`sslmode=require`) |
| `NEON_AUTH_BASE_URL` | yes | Neon Auth project endpoint |
| `NEON_AUTH_COOKIE_SECRET` | yes | Encrypts the session cookie |
| `PORTAL_TOKEN_SECRET` | recommended | Signs tenant portal links; falls back to the auth secret, then `DATABASE_URL` |
| `PAYWAY_WEBHOOK_SECRET` | for payments | Shared secret for `POST /api/payments/webhook`; the endpoint returns 503 when unset |
| `TELEGRAM_WEBHOOK_SECRET` | for alerts | Secret token for `POST /api/payments/telegram` |

Generate secrets with `openssl rand -hex 32`. Never commit `.env.local`; only `.env.example`
(placeholders) belongs in version control.

## Database & migrations

Schema changes live in `migrations/` as ordered, reviewable SQL files:

| File | Purpose |
| --- | --- |
| `001_add_maintenance_fields.sql` | Maintenance ticket workflow and technician fields |
| `002_payment_alert_idempotency.sql` | De-duplication keys for payment alerts |
| `003_technicians.sql` | Technician records and assignments |
| `004_payments_ledger.sql` | Payments ledger with receipts, invoice tenant snapshot and due dates, one invoice per room per month, late-fee policy |
| `005_tenancies_deposits.sql` | Tenancy records, deposits and move-out settlement |
| `006_reminder_log.sql` | Daily reminder de-duplication log |
| `007_maintenance_expense_link.sql` | Links posted maintenance expenses to their ticket so cost edits stay in sync |
| `008_tariff_modes.sql` | Utility tariff modes per property and room |
| `009_landlord_workflow.sql` | Landlord workflow fields and lease renewal support |
| `010_invoice_lines.sql` | Normalized invoice line items |

Apply them with `npm run migrate` (runs `scripts/migrations/migrate-neon.mjs` against `DATABASE_URL`), or
call `npm run migrate:<name>` for a single file. Because migrations are additive SQL, they are
safe to run against a fresh branch and can be reviewed in a pull request like any other code.

> `supabase/` holds the historical Postgres schema and seed data from the project's original
> Supabase deployment. It is kept for reference; new work targets `migrations/` and Neon.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Development server on port 3000 |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Unit tests (Vitest, single run) |
| `npm run test:watch` | Vitest in watch mode |
| `npm run check` | Run typecheck, lint, and unit tests together |
| `npm run migrate` | Apply all pending migrations |
| `npm run migrate:maintenance` / `:payments` / `:technicians` / `:ledger` | Apply one migration |
| `npm run db:inspect` | Print tables, columns and row counts from the database |
| `npm run db:seed` | Load demo data (`scripts/db/seed-sokha.mjs`) |
| `npm run db:check` | Connectivity check for Postgres and object storage |

## Testing & CI

Unit tests cover the money-critical pure logic — billing calculations, PayWay payload parsing,
portal token signing and constant-time secret comparison — under `tests/unit`.

CI runs on every push to `main` and every pull request: install, typecheck, lint, unit tests,
then a production build. Builds run with dummy credentials because CI never contacts the
database.

## Deployment

1. Create a Neon project and copy the pooled `DATABASE_URL`.
2. Enable Neon Auth and set `NEON_AUTH_BASE_URL` and `NEON_AUTH_COOKIE_SECRET`.
3. Import the repository into your host (Vercel is the default target) and add every variable
   from the table above to the environment.
4. Run `npm run migrate` against the production database before the first deploy.
5. Point the PayWay and Telegram webhooks at `/api/payments/webhook` and
   `/api/payments/telegram` with their secrets configured.

## Security

- Database credentials and webhook secrets exist only as server-side environment variables.
- Role and property scope are resolved server-side per request, never trusted from the client.
- Tenant portal access uses signed links bound to a property and room rather than shared logins.
- Webhook endpoints authenticate with a shared secret compared in constant time and are
  safe to retry.
- Personal data is limited to what operating a rental requires; access is scoped to the
  owning organisation.

## Project structure

```
app/
  (auth)/            sign-in, sign-up, verification, password reset
  (marketing)/       public site: landing, ecosystem, institutional, portfolio, resident
  api/               route handlers: properties, rooms, residents, invoices,
                     expenses, maintenance, meters, payments, portal, staff, reports
  dashboard/         authenticated workspace (/dashboard) — rooms, residents, invoices,
                     payments, expenses, maintenance, meters, reports, staff, settings
  portal/            tokenised tenant portal, per room
  invite/            staff invitation acceptance
  auth/              OAuth and email callback routes
components/
  ui/                shadcn/ui primitives
  layout/            theme provider, theme and language toggles
  modals/            modal shell and its panel contents
  dashboard/         workspace screens (rooms, residents, finance, reports, staff, ...)
  auth/              sign-in and sign-up building blocks
  landing/           marketing page sections
  portfolio/         marketing case-study sections
  portal/            tenant portal views
  system/            error and empty states
lib/
  auth/              Neon Auth client, server session, role guards
  neon/              pooled database client
  i18n/              English/Khmer translations
  billing/           rent and utility calculations, invoice status, print reports
  payments/          payment recording, alerting, PayWay payload parsing
  portal/            signed portal links and token verification
  security/          constant-time secret comparison
  dashboard/         dashboard aggregations
  tenancy/           deposits, lease renewal, move-out settlement
  automation/        scheduled billing and arrears reminder digests
migrations/          ordered SQL schema migrations (applied via scripts/migrations)
scripts/
  migrations/        migration runner and one-off schema scripts
  db/                seed, inspection and connectivity utilities
docs/                architecture and workflow design notes (`docs/ARCHITECTURE.md`)
supabase/            historical Supabase schema and seed data (reference only)
tests/unit/          Vitest unit tests for billing, tenancy, payments, portal and security logic
```

Build output (`.next/`, `.next-verify/`, `.next-qa/`) and `node_modules/` are generated and ignored by git. `.gitattributes` marks generated artifacts as vendored so they stay out of GitHub's language statistics.

---

© 2026 VuthDev2. All rights reserved. This repository is proprietary; no licence is granted
for redistribution or commercial use without permission.
