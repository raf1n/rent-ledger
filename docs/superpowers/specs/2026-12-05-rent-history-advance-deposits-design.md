# Bhara Khata — v2: Rent History, Advance, Deposits, Register, Manage UX

**Date:** 2026-12-05
**Status:** draft for owner approval

This is an addendum to `2026-12-02-bhara-khata-design.md`. The v1 app is
built and shipped (dashboard, record payment, tenant ledger, outstanding
report, manage tree, PIN gate, Bangla-first i18n). This iteration fixes two
correctness leaks in the money model and adds the features the owner asked
for, plus a restructure of the `/manage` screens. It deliberately reverses
one v1 rule (see "Overpayment").

## Intent

Make the numbers trustworthy as rent changes over time and as tenants pay
ahead, give the owner the two missing pieces of a paper khata (advance /
security deposit and a per-month collection sheet), and make the
configuration screens legible to a non-technical user.

Primary users are unchanged: the owner (developer) and his mother
(non-technical, Bangla-speaking), phone-first.

## Scope (in this iteration)

1. Effective-dated rent history, replacing the single `units.monthly_rent`.
2. Overpayment / advance: surplus on a month carries forward to the next
   unpaid month; the remainder shows as an advance credit.
3. A separate, returnable security-deposit record per tenancy.
4. Tap-to-call from tenant cards and tenant screens.
5. A per-month collection register.
6. A UX restructure of `/manage` (explicit drill-down).

## Non-goals (unchanged or newly deferred)

- Multi-tenant SaaS, multiple owners, roles, per-user auth.
- Online payments, SMS/notification reminders, PDF export.
- Editing historical payments beyond delete/re-record (unchanged).
- Partial deposit refunds (a deposit is recorded once and refunded once; see
  Deposits).
- Auditing who changed what (two users share one PIN).

## Anti-goals

- Any screen computing dues inline. All money math stays in
  `lib/rent-ledger.ts` as pure functions with unit tests.
- Dense admin UI, sidebars, icon-only controls, English-only affordances.
- Introducing a second source of truth for rent.

## Constraints (unchanged)

- Next.js App Router, TypeScript strict, Tailwind, Drizzle + libSQL/Turso,
  Vercel. Server Actions for every write.
- Bangla is display-only. Month keys stay `"YYYY-MM"`, dates ISO, amounts
  integers.
- `Asia/Dhaka` clock for "today"/"current month".

---

## Approaches considered

### Rent history

- **A1 (chosen):** a `rent_charges(unit_id, amount, effective_from)` table
  is the single source of truth. "Current rent" is the latest charge with
  `effective_from <= this month`. `units.monthly_rent` is removed.
- **A2:** keep `monthly_rent` and layer an overrides table on top. Rejected:
  two sources of truth, the exact drift bug this change exists to kill.

**Scope — per room (owner-confirmed).** One timeline per unit, shared by every
tenancy that occupies it. A change that would reprice a month already covered
by an ended tenancy is blocked, so a settled month can't flip. The alternative
(rent attached to each tenancy) is exact for same-month handovers but makes
every rent screen and query tenancy-based; rejected for simplicity.

### Overpayment representation

The owner chose "carry to the next unpaid month". Two ways to represent it:

- **B1 (chosen):** one oldest-first allocation pass. A month's `received`
  (actual payments tagged to it) plus any `carriedIn` from earlier months is
  applied up to that month's rent; the balance is `expected - applied`; any
  remainder becomes `carriedIn` for the next month. After the last owed
  month, the remainder is the tenant's `advanceCredit`.
- **B2:** rewrite the surplus into a synthetic payment row on the next month.
  Rejected: hides history, duplicates money, breaks the diary model.

**This reverses the v1 rule** "overpayment of one month does not spill into
another." It stays true that a payment's `for_month` is where it lands; only
the *overflow above that month's rent* carries forward. A payment tagged for
a later month never moves backward to cover an earlier unpaid month.

### Clearing advance credit

- **Chosen (owner-confirmed):** an `advance_refunds` record per cash return.
  `advanceCredit` is the leftover carry minus recorded returns, clamped at 0.
- **Rejected:** informational-only credit cleared by delete-and-re-record —
  invisible to a non-technical user and destructive to history.

### Deposits

- **C1 (chosen):** a `deposits` table — `amount`, `received_on`,
  `refunded_on?`, `note`. One active (unrefunded) deposit per tenancy.
- **C2:** a single integer column on `tenants`. Rejected: no dates, no return
  state, no history.

### Monthly register placement

- **D1 (chosen):** a segmented toggle at the top of `/reports` —
  "Outstanding | Monthly register" — with a month picker on the register side.
  Keeps the four-tab bottom nav intact.
- **D2:** a fifth nav tab. Rejected: crowds the bar, breaks the four-tab
  language.
- **D3:** a standalone `/register` page linked from Reports. Rejected: an
  extra hop for a view that belongs next to the outstanding report.

### Manage UX

- **Chosen: explicit drill-down.** Keep the three levels (property → unit →
  tenant) but make each screen legible: a tappable breadcrumb, a real heading,
  labeled action buttons instead of a pencil/plus glyph, add actions always
  visible, and Delete always shown (disabled with a reason when blocked).
- Rejected: a single inline tree page (long and cramped on a phone) and a
  view/edit split (more pages, more taps for a non-technical user).

---

## Data model changes

### New: `rent_charges`

**Rent is per room (owner-confirmed).** One timeline per unit serves every
tenancy that occupies it. A change applies only from a month that no
already-ended tenancy covers, so a settled month can never be repriced; see
"Rent change rules" below.

```
rent_charges
  id             integer pk
  unit_id        integer fk -> units.id (onDelete cascade)
  amount         integer        -- BDT monthly rent
  effective_from text           -- "YYYY-MM"
  unique(unit_id, effective_from)
  index(unit_id, effective_from)
```

`onDelete: cascade` means deleting a vacant unit also removes its rent
timeline (units are already blocked from deletion while they have tenants).

Pure resolver in `lib/rent.ts` (imported by `lib/rent-ledger.ts`; no DB
imports):

- `rentForMonth(charges, month)` → amount of the latest charge with
  `effective_from <= month`; if none, the earliest charge's amount (never 0,
  so a legacy boundary can't silently zero a due).
- `currentRent(charges, todayMonth)` → `rentForMonth(charges, todayMonth)`.

`units.monthly_rent` is removed. Every place that showed a unit's rent now
shows `currentRent` computed from its charges (`getManageTree` loads charges
once and exposes `monthlyRent` per unit as this value; the property rent sum
uses it).

### New: `deposits`

```
deposits
  id          integer pk
  tenant_id   integer fk -> tenants.id (onDelete cascade)
  amount      integer
  received_on text           -- "YYYY-MM-DD"
  refunded_on text, nullable -- null = held
  note        text, nullable
  index(tenant_id)
```

"Deposit held" for a tenant = sum of `amount` where `refunded_on is null`.
Only one unrefunded deposit per tenant (enforced in the action). Deleting a
tenant is blocked while a held deposit exists (the action shows "return the
deposit first"); refunded rows cascade away with the tenant.

### New: `advance_refunds`

Records cash handed back against an overpaid advance (owner-confirmed). It is
a liability record, not rent: it never affects which months are covered, only
the held advance figure.

```
advance_refunds
  id          integer pk
  tenant_id   integer fk -> tenants.id (onDelete cascade)
  amount      integer
  refunded_on text -- "YYYY-MM-DD"
  note        text, nullable
  index(tenant_id)
```

`advanceCredit` shown to the user = `max(0, leftoverCarry - sum(advance_refunds))`.
A refund is rejected if it exceeds the current advance credit.

### Unchanged tables

`properties`, `units` (minus the dropped column), `tenants`, `payments`.

### Migration (ordered; this ordering matters)

1. **0001 — add + backfill.** Create `rent_charges`; then, before the column
   disappears, backfill one charge per unit from its current rent:

   ```sql
   INSERT INTO rent_charges (unit_id, amount, effective_from)
   SELECT u.id, u.monthly_rent,
          COALESCE((SELECT MIN(substr(t.move_in_date, 1, 7))
                    FROM tenants t WHERE t.unit_id = u.id), '1970-01')
   FROM units u;
   ```

   Using each unit's earliest move-in month preserves the exact history shown
   today.
2. **0002 — drop `units.monthly_rent`.** Generated table-rebuild by
   drizzle-kit.
3. **0003 — add `deposits` and `advance_refunds`.** No backfill; both start
   empty.

Because `drizzle-kit generate` emits a single diff, the add+backfill and the
drop must not be generated together. Generate the `rent_charges` table into
0001, hand-append the backfill INSERT, then generate 0002 for the column drop.
`db/seed.ts` is updated to insert charges instead of `monthly_rent`.

The app targets Turso in production, so **do not assume an empty database**:
the backfill is what preserves real history, and it must run before the column
drop. Verify against a copy of production data, not just the seed.

`npm run db:seed` history: seed inserts one charge per unit at the current
month (tenants' move-in is the current month).

---

## Ledger core (`lib/rent-ledger.ts`)

`LedgerInput` replaces `monthlyRent: number` with `rentCharges: RentCharge[]`
(resolved via `rentForMonth`) and gains `refunds: { amount: number }[]`. The
v1 function names stay.

`LedgerRow` gains:

- `received` — sum of payments tagged to this month (was `paid`; keep `paid`
  as the displayed name in the UI, but the struct carries `received` clearly).
- `carriedIn` — how much of this month's `applied` came from earlier surplus.
- `applied` — `min(carryBefore + received, expected)`, so
  `expected = applied + balance` always reconciles.
- `balance` — `expected - applied` (never negative).

`buildTenantLedger` becomes a single oldest-first walk:

```
carry = 0
for month in months(firstMonth .. lastMonth):
  expected  = rentForMonth(charges, month)
  received  = sum(payments.forMonth === month)
  available = carry + received
  applied   = min(available, expected)
  carriedIn = min(carry, applied)   // part of applied that came from prior surplus
  balance   = expected - applied
  carry     = available - applied
  row = { month, expected, received, applied, carriedIn, balance, ... }
```

`lastMonth` is `min(moveOutMonth, todayMonth)` when moved out, else
`todayMonth`, so no future rows are created. Anything left in `carry` after
the last row is the raw advance; the reported **advance credit** subtracts
`advance_refunds` (see below).

Because `validatePayment` already rejects future `for_month`, a prepayment is
recorded against the current month and surfaces as `advanceCredit`; the ledger
does **not** fabricate future month rows.

`LedgerSummary` gains `advanceCredit`. `totalDue`, `monthsBehind`,
`currentMonthDue`, `oldestUnpaidMonth` keep their current meaning (a month
covered by carry has balance 0 and is not behind).

Status per row is unchanged in precedence (`paid` → `partial` → `late` →
`unpaid`); a month fully covered by carry is `paid` with `received = 0` and
`paidOn = null`.

**Edge — moved-out tenant with leftover carry:** if a tenancy ended with
unapplied carry, it is still reported as `advanceCredit` on that tenant (money
held), and the tenant page labels it as refundable. `advanceCredit` =
`max(0, leftoverCarry − sum(advance_refunds))`. It is not netted against the
deposit (separate pots).

---

## Screens & UX

### Record payment (`/pay`)

No structural change. `TenantOption.monthlyRent`, used to prefill the amount,
becomes **the rent for `oldestUnpaidMonth`** (fallback current rent), so a
prefill matches the month being paid after a rent change.

### Dashboard (`/`)

`TenantCard` gains, when `advanceCredit > 0`, a small neutral badge
"৳X অগ্রিম" (advance). The colour-coded state logic is unchanged.

### Tenant ledger (`/tenants/[id]`)

- The three summary tiles stay; add an **advance** tile when
  `advanceCredit > 0`.
- Row detail shows a muted "অগ্রিম থেকে ৳Y" line when `carriedIn > 0`, and a
  muted "৳Z অগ্রিমে গেছে" hint when `received > expected` (surplus left the
  month). `paid`/expected columns keep their meaning.
- New **deposit** section: shows the held deposit (amount, received date) with
  "Refund deposit" when held, or a "Record deposit" form when none. A held
  deposit can be deleted (typo correction) while unreleased; refunded ones stay
  as history. Deposit writes are Server Actions; revalidate the tenant path.
- New **advance** section when `advanceCredit > 0`: shows the held advance and
  an "Advance returned" action (amount + date) that records an
  `advance_refunds` row; deleting that row restores the credit.

### Reports (`/reports`)

- A segmented control: **Outstanding | Monthly register** (`?view=register`).
- Register: a month picker (reuse the 24-month list from `/pay`), then every
  tenant active in that month (`moveIn <= month <= moveOut or null`) as a row
  from their ledger: expected, covered, balance, status. Unpaid and late sort
  first, then by name. Mobile cards, `md:` table, same visual language as the
  dashboard.
- **Covered** = `sum(applied)` for that month. It reconciles with
  expected − outstanding, but note it can include advance carried in from
  earlier months, so a fully-paid-ahead tenant shows covered with no cash
  handed over that month. The paid/unpaid count counts balance 0 as paid.
- A secondary **cash received in {month}** total = `sum(payments where
  paidOn falls in that month)`, so October rent paid in December shows in
  December's cash line while still covering October. Deposits are excluded from
  every register money column.
- `getMonthlyRegister(month)` builds per-tenant ledgers with the shared
  functions; no inline money math.

### Manage (`/manage`, property, unit, tenant pages)

Restructure per the chosen wireframe:

- **Breadcrumb** at the top of every sub-page, tappable:
  `Manage › {property} › {unit} › {tenant}` (show the segments that apply).
- **Real heading** and a one-line context under it (type + address for a
  property; property + current rent for a unit; unit + property for a tenant).
- **Edit** is a visible, labeled button ("Edit property / Edit unit / Edit
  tenant") that expands the form — no bare pencil glyph.
- **Section headings with counts**: "Rooms (2)", "Tenants (2)".
- **Add** is always visible as a labeled button ("+ Add room", "+ Add tenant")
  that expands the form; a **vacant** unit card shows "+ Add tenant" directly.
- **Delete** is always visible; when blocked by children it renders disabled
  with the reason ("Has rooms — remove them first"), instead of disappearing.
- **Rent change** is split out of the generic unit edit: "Edit unit" changes
  the label; a separate "Change rent" action takes an amount and an
  **effective-from month**. Creating a unit creates its first charge (default
  effective month = this month). The unit page lists the charge history with a
  delete/void action for typos.

  **Rent change rules (owner-confirmed per-room timeline):**
  - The effective month may be this month, a future month, or a past month
    **within the current open tenancy** (for corrections).
  - It may **not** fall in a month already covered by an ended tenancy — that
    would reprice a settled month — and not before the unit's earliest tenancy
    month.
  - If a charge already exists for that month, the action updates it (upsert),
    rather than relying on the unique constraint.
  - A change that would alter a month that already has payments shows a
    warning before saving.
- **Move-out** keeps the quick "Mark as moved out (today)" action; the edit
  form still accepts a move-out date for back-dating, with helper text making
  the relationship clear.

---

## Tap-to-call

- `lib/phone.ts`: `normalizeBdPhone(raw)` — strip spaces/dashes/parens;
  `01XXXXXXXXX` (11 digits) → `+8801XXXXXXXXX`; `880…` → `+880…`; already
  `+880…` kept; anything unrecognized returned cleaned. Pure + unit-tested.
- `components/call-button.tsx`: a `<a href="tel:…">` pill, min 44px, icon +
  Bangla label (`ফোন করুন` / `Call`). Only rendered when the tenant has a
  phone.
- Shown on: the dashboard `TenantCard`, the tenant ledger header, the reports
  rows, and the manage tenant page. It must not be nested inside another link
  (the dashboard card is a link), so on the card it sits outside the anchor —
  the card becomes a container with the link on the name/body and a separate
  call button.

## i18n additions

New keys in `lib/i18n/messages.ts` (`bn` + `en`), at least: `advance`,
`advanceFrom`, `advanceReturned`, `recordAdvanceReturn`, `deposit`,
`depositHeld`, `recordDeposit`, `refundDeposit`, `depositRefunded`,
`deleteDeposit`, `register`, `outstanding`, `monthExpected`, `monthCovered`,
`cashReceived`, `monthOutstanding`, `call`, `changeRent`, `effectiveFrom`,
`rentChanged`, `rentHistory`, `deleteRentCharge`, `vacant`, `hasRoomsFirst`,
`addRoom`, `editRent`, `recordDepositAmount`, new error keys
(`deposit_amount_invalid`, `deposit_exists`, `advance_amount_invalid`,
`advance_refund_exceeds`, `rent_effective_invalid`, `rent_locked_month`).
Numerals/format via existing `formatTaka`/`formatMonth`/`formatDate`.

## Validation

- `validateDeposit({ amount, receivedOn, refundedOn?, note })` in
  `lib/entity-validation.ts`: positive integer amount, valid ISO dates,
  `refunded_on >= received_on` if set, note ≤ 200.
- `validateAdvanceRefund({ amount, refundedOn, note, currentCredit })`:
  positive integer, valid date, note ≤ 200, and `amount <= currentCredit`.
- `validateRentChange({ amount, effectiveFrom, unit })`: positive integer,
  valid `"YYYY-MM"`, not before the unit's earliest tenancy month, and not in
  a month covered by any ended tenancy (`effectiveFrom <= maxEndedMoveOutMonth`
  is rejected with `rent_locked_month`).
- Delete guards in `db/guards.ts`: deleting a tenant is blocked while a held
  deposit exists (payments are already a blocker); deleting a unit cascades its
  rent charges (already blocked while tenants exist).
- Actions call `requireSession()` and revalidate affected paths.

## Testing (Vitest, extend the existing suite)

- `rent-ledger`: rent change mid-tenancy (old months keep old rent);
  overpayment carries to the next month; carry fully covers a month
  (`received 0`); surplus beyond the last owed month becomes `advanceCredit`;
  a later-tagged payment does not move backward; moved-out tenant with leftover
  carry; `advance_refunds` reduce the credit and clamp at 0; existing
  paid-up/partial/late/current-month cases still pass.
- `rent.ts`: `rentForMonth` boundary, before-first-charge fallback,
  `currentRent` with a future-scheduled charge.
- `phone.ts`: `01…`, `880…`, `+880…`, spaces/dashes, invalid input.
- `entity-validation`: deposit, advance-refund, and rent-change rules,
  including `rent_locked_month` when a change would reprice an ended tenancy.
- `db/queries`: monthly register membership, covered total, cash-received
  total, and paid/unpaid count with a fixed today; `TenantOption` rent =
  oldest-unpaid-month rent.
- Delete guards: a tenant with a held deposit cannot be deleted.
- Update any test that referenced `units.monthly_rent`.

## Rollout order (each step independently shippable)

1. `rent_charges` + backfill + resolver + drop `monthly_rent` (make history
   correct again).
2. Carry / `advanceCredit` + `advance_refunds` (schema, actions, UI hints).
3. Deposits (schema, actions, tenant-page UI).
4. Tap-to-call.
5. Monthly register.
6. `/manage` UX restructure.

## README

Remove the "Known limitation" about `units.monthly_rent`; document the
effective-dated rent model and the advance/deposit behaviour.

## Left to the builder

- Exact component decomposition, Tailwind tokens, and the visual polish of the
  new badge/tiles/breadcrumb.
- How the segmented control is implemented (`searchParams` vs a small client
  toggle) as long as the default view is Outstanding.
- Whether the call button is an icon-plus-label pill or a full-width button,
  as long as labels are never icon-only and tap targets stay ≥ 44px.
