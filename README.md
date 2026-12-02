# ভাড়া খাতা (Bhara Khata)

A small, private rent ledger for a household with a few rental units. It
replaces a paper diary: every payment records **which month the rent is for**
(`for_month`) separately from **when the money actually arrived** (`paid_on`),
so late and out-of-order payments stay legible and every total is derived, never
typed in twice.

Bangla-first UI with an English toggle, Bangla numerals by default, mobile-first
layout with a bottom navigation bar.

## The one rule that matters

`for_month` and `paid_on` are independent. October's rent paid in December is
still October's rent. Nothing in the app infers a month from a date, and all
dues/arrears logic lives in one place — `lib/rent-ledger.ts` — which every
screen imports.

A month is owed from its first day, but a tenant is only counted as *behind*
once that month has ended. Partial payments leave the remainder owed for that
month and never spill into the next one.

## Stack

- Next.js 16 (App Router, Turbopack), React 19, TypeScript strict
- Tailwind CSS 4
- Drizzle ORM + libSQL (`@libsql/client`), local file in development, Turso in production
- Vitest for the ledger, date, i18n, validation and query layers
- Server Actions for every write; no client-side database access

## Setup

```bash
npm install
cp .env.example .env.local
```

Put a PIN in `.env.local` (long is fine — it is a passphrase, not a 4-digit code):

```
APP_PIN=choose-something-long
```

Then create the database and load demo data:

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

Open http://localhost:3000, enter the PIN, and you should see four demo tenants
covering green (paid up), amber (this month due) and red (behind) states, plus a
moved-out tenant with arrears in the report.

## Production (Turso + Vercel)

1. Create a database at Turso and copy its URL and token.
2. Set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` in the Vercel project, plus
   `APP_PIN`.
3. Apply migrations against Turso before the first request:

```bash
TURSO_DATABASE_URL=libsql://... TURSO_AUTH_TOKEN=... npm run db:migrate
```

Without `TURSO_DATABASE_URL` the app falls back to `file:./local.db`, which is
fine locally and wrong on a serverless host. Set it in production.

The PIN sets an HMAC-signed httpOnly cookie for 30 days. Changing `APP_PIN`
invalidates every existing session. There is no user table and no password
reset — this is a two-person household app, not a multi-tenant service.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and serve |
| `npm test` | Vitest suite (74 tests) |
| `npm run lint` | ESLint flat config |
| `npm run db:generate` | Generate a migration from `db/schema.ts` |
| `npm run db:migrate` | Apply migrations to the configured database |
| `npm run db:seed` | Wipe and re-insert demo data (development only) |

## Known limitation

`units.monthly_rent` is a single current value. If you raise a unit's rent,
`npm run db:seed`'s history and any past months are recomputed at the new rent,
so old fully-paid months can start showing a balance. Rent changes need a rent
history table before they can be recorded honestly; until then, raise rent only
for a new tenancy and treat the unit's old ledger as read-only history.
