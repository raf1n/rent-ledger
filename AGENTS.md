# AGENTS.md — Bhara Khata (ভাড়া খাতা)

**Project name**: Bhara Khata (ভাড়া খাতা — "rent ledger/diary"). Use this
as the repo name, package name (`bhara-khata`), and app title/branding
throughout. The name deliberately echoes the paper diary it replaces.

## Project summary

A small, private rent-tracking app to replace a paper diary. The owner has
multiple rental properties (buildings and tin-shed houses), each with one
or more rented units/tenants. Every month a payment may or may not be made,
and tenants sometimes pay late or out of order (e.g. October's rent paid
in December). The app must clearly separate **which month a payment is
for** from **when it was actually paid**, and show at a glance who is
behind and by how much.

Primary users: the owner (developer) and his mother (non-technical, Bangla
speaking). The UI must be usable by someone who does not read English
comfortably.

## Tech stack

- **Framework**: Next.js (App Router), TypeScript
- **Database**: Turso (libSQL)
- **ORM**: Drizzle ORM (preferred over Prisma for Turso support)
- **Hosting**: Vercel
- **Styling**: Tailwind CSS
- **i18n**: lightweight custom dictionary (not a heavy i18n library) —
  Bangla-first UI with an English toggle. Bangla font: Hind Siliguri or
  Noto Sans Bengali.

Do not introduce other databases, ORMs, or hosting targets without
confirming with the owner first.

## Core data model

```
properties
  id            integer, pk
  name          text            -- e.g. "Main Building", "Tin Shed 1"
  type          text            -- "building" | "tin_shed"
  address       text

units
  id            integer, pk
  property_id   integer, fk -> properties.id
  label         text            -- e.g. "2nd Floor", "Room A"

rent_charges
  id             integer, pk
  unit_id        integer, fk -> units.id
  amount         integer        -- BDT monthly rent from effective_from
  effective_from text            -- "YYYY-MM"; effective-dated rent timeline

tenants
  id            integer, pk
  unit_id       integer, fk -> units.id
  name          text
  phone         text, nullable
  move_in_date  date
  move_out_date date, nullable

payments
  id            integer, pk
  tenant_id     integer, fk -> tenants.id
  amount        integer         -- in BDT, may be a partial payment
  for_month     text            -- "YYYY-MM", the rent period this covers
  paid_on       date            -- the actual date money was received
  note          text, nullable
```

### Critical rule

`for_month` and `paid_on` are independent. Never assume a payment's month
from its `paid_on` date. All "who owes what" logic is derived, not stored:

- **Months owed** for a tenant = every calendar month from `move_in_date`
  (or `move_out_date` if set) to the current month, minus any month that
  has a `payments` row covering it via `for_month`.
- **Outstanding balance** = for each owed month, the rent in effect for that
  month (the latest `rent_charges` row with `effective_from` at or before it)
  minus the sum of `payments.amount` where `for_month` matches that month
  (supports partial payments).
- **Late flag** = a payment where the month of `paid_on` is later than
  `for_month`.

Keep this calculation logic in one shared module (e.g.
`lib/rent-ledger.ts`) and reuse it everywhere rather than recomputing
inline in pages/components.

## Features (v1 scope)

1. **Dashboard** — all units with current status (paid-up / behind, and by
   how many months).
2. **Tenant ledger view** — month-by-month table per tenant: expected
   amount, paid amount, paid date, status. This is the digital replacement
   for the diary page.
3. **Record payment form** — select tenant → amount → `for_month` →
   `paid_on` (defaults to today, editable) → optional note.
4. **Partial payments** — a tenant can pay less than full rent for a given
   month; the remainder still shows as owed for that month.
5. **Outstanding report** — single page, total dues across all
   tenants/units, sorted by most overdue.

Do not build authentication beyond a simple shared PIN/password gate
unless asked — this is a two-user household app, not a multi-tenant SaaS.

## i18n conventions

- Store all data (month keys, dates, amounts) in plain ISO/English format
  internally. Never store Bangla text in `for_month` or date fields.
- Bangla is a **display-layer** concern only — translate month names,
  labels, and UI strings via a small `lib/i18n.ts` dictionary.
- Default UI language: Bangla. Provide a toggle to English.
- Numerals: default to Bangla numerals (১২,০০০) for amounts shown to the
  owner's mother; confirm with the owner before changing this default.

## Conventions

- TypeScript strict mode on.
- Keep Drizzle schema in `db/schema.ts`, migrations via `drizzle-kit`.
- Server Actions (or API routes) for all writes; no client-side direct DB
  access.
- Favor plain, simple UI (tables, forms) over complex components — this
  app is read/data-entry heavy, not visually fancy.
- Write any derived/computed logic (dues, late flags) as pure functions
  with unit tests, since correctness here matters more than UI polish.

## UI/UX design direction

The primary daily user is non-technical (the owner's mother), so the UI
must be simple, mobile-first, and scannable at a glance — not a dense
admin dashboard.

### Layout

- **Mobile-first, not just responsive**: design for a phone screen first,
  then progressively enhance for tablet/desktop. Use Tailwind's `sm:`/`md:`
  prefixes as enhancements on top of a mobile base, not the other way
  around.
- **Bottom navigation bar on mobile** (Dashboard / Record Payment /
  Tenants / Reports) instead of a hamburger menu — fewer taps, always
  visible.
- **Cards instead of tables on small screens**: show each tenant as a
  card (name, unit, status badge, amount owed) on mobile; switch to a
  full table only at `md:` and above.

### Visual hierarchy

- **Color-coded status** is the main visual device: green = paid up,
  yellow = paid late, red = overdue. The dashboard should be scannable by
  color alone.
- Large, legible type for names and amounts. Bangla text needs enough
  size/line-height to stay readable — minimum ~16px body text with
  comfortable line-height for Bangla script.
- Minimal chrome: no sidebars, no icon-only navigation. Pair icons with
  Bangla labels, never icons alone.

### Recording a payment

- This is the most frequent action — make it the most prominent (a
  floating action button or a prominent button at the top of the
  dashboard), not buried in a menu.
- Keep the form short and single-screen (no multi-step wizard): tenant
  (searchable dropdown), amount (pre-filled with the unit's monthly rent,
  editable for partial payments), `for_month` (month picker, defaulting
  to the oldest unpaid month), `paid_on` (defaults to today).

### Practical constraints

- Minimum tap target size ~44px — this app will likely be used
  one-handed.
- Avoid modals-within-modals; prefer single-screen flows.
- Apply the same color-coded status and card-first pattern consistently
  across dashboard, tenant ledger, and reports so the visual language
  stays predictable.

## Open questions to confirm with the owner before assuming

- Exact number of properties/units/tenants to seed for development.
- Whether partial payments are needed in v1 or can wait.
- Whether Bangla numerals are wanted by default or only English.
- Whether the mother will use this on a phone (mobile-first) or desktop.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
