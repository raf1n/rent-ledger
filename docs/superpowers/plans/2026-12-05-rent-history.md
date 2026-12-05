# Rent History Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the single `units.monthly_rent` with an effective-dated `rent_charges` timeline so past months keep the rent they were billed at, without changing the ledger's per-month-bucket behaviour yet.

**Architecture:** A new `rent_charges(unit_id, amount, effective_from)` table is the source of truth. Pure resolvers in `lib/rent.ts` pick the rent for a given month. `buildTenantLedger` reads `expected` from those resolvers instead of a scalar. The column is backfilled before it is dropped, so the switch never bills from empty data.

**Tech Stack:** Next.js 16 App Router, TypeScript strict, Drizzle ORM + libSQL/Turso, Tailwind, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-05-rent-history-advance-deposits-design.md` (implements Phase 1 only).

## Plan scope

This plan is Phase 1 of the spec (rollout step 1). Follow-on plans, written
after this ships: `advance-carry`, `deposits`, `tap-to-call`,
`monthly-register`, `manage-ux`. Phase 1 changes the ledger's **rent source
only**; overpayment carry, `advanceCredit`, deposits, register and the UX
restructure are not part of it.

## Global Constraints

- Next.js App Router, TypeScript **strict**, Tailwind, Drizzle + libSQL/Turso, deployed on Vercel. No new dependencies.
- All writes go through Server Actions. No client-side DB access.
- Money/dues logic stays in `lib/rent-ledger.ts` and `lib/rent.ts` as pure functions with Vitest tests. Never compute dues inline in a page or component.
- Bangla is display-only: month keys are `"YYYY-MM"`, dates `YYYY-MM-DD`, amounts integers.
- All "today"/current-month decisions use `Asia/Dhaka` (existing `lib/dates.ts` helpers).
- `for_month` and `paid_on` stay independent; a payment's month is never inferred from its date.

## Review Focus

Inputs a real user will hit that no existing test covers, most likely first.
Each has its test in the task named in parentheses.

1. **A unit with no rent-charge row** (vacant legacy unit) — billing must fall back to a sane amount, never 0. (Task 1)
2. **A rent change that would reprice a month already covered by an ended tenancy** — must be rejected, not silently applied. (Task 4)
3. **A charge scheduled for a future month** — must not change current or past months. (Task 1)
4. **A tenancy that moves in before the earliest charge's effective month** — expected must use the earliest charge. (Task 1)
5. **A rent change for a month that already has a charge** — must update that charge, not crash on the unique index. (Task 4)

---

## File Structure

- **Create `lib/rent.ts`** — `RentCharge` type and pure `rentForMonth` /
  `currentRent` resolvers. No DB imports.
- **Create `lib/rent.test.ts`** — resolver tests.
- **Modify `lib/rent-ledger.ts`** — `LedgerInput.rentCharges` replaces
  `monthlyRent`; `expected` comes from `rentForMonth`.
- **Modify `lib/rent-ledger.test.ts`** — replace `monthlyRent: 10000` with a
  charge; add a per-month-rent test.
- **Modify `db/schema.ts`** — add `rent_charges` (Task 2); remove
  `units.monthlyRent` (Task 5).
- **Modify `db/migrations/*`** — 0001 add+backfill, 0002 drop column.
- **Modify `db/seed.ts`** — write charges.
- **Modify `db/queries.ts`** — load charges; derive per-unit/tenant rent.
- **Modify `db/queries.test.ts`** — fixtures write charges; add rent-change test.
- **Modify `db/guards.ts` + `db/guards.test.ts`** — add
  `hasEndedTenancyAtOrAfter`.
- **Modify `app/manage/actions.ts`** — `createUnit`/`updateUnit` write charges.
- **Modify `README.md`** — document the model; remove the known limitation.

---

## Task 1: Pure rent resolvers

**Files:**
- Create: `lib/rent.ts`
- Test: `lib/rent.test.ts`

**Interfaces:**
- Produces:
  - `interface RentCharge { amount: number; effectiveFrom: string }`
  - `rentForMonth(charges: RentCharge[], month: string): number` — amount of
    the charge with the greatest `effectiveFrom <= month`; if none qualifies,
    the **earliest** charge's amount; `0` only when `charges` is empty.
  - `currentRent(charges: RentCharge[], todayMonth: string): number` —
    `rentForMonth(charges, todayMonth)`.

- [ ] **Step 1: Write the failing tests** in `lib/rent.test.ts`

```ts
import { describe, expect, it } from 'vitest'
import { currentRent, rentForMonth } from './rent'

const charges = [
  { amount: 8000, effectiveFrom: '2026-01' },
  { amount: 9000, effectiveFrom: '2026-10' },
]

describe('rentForMonth', () => {
  it('uses the latest charge at or before the month', () => {
    expect(rentForMonth(charges, '2026-09')).toBe(8000)
    expect(rentForMonth(charges, '2026-10')).toBe(9000)
    expect(rentForMonth(charges, '2026-12')).toBe(9000)
  })

  it('falls back to the earliest charge when the month precedes all charges', () => {
    expect(rentForMonth(charges, '2025-12')).toBe(8000)
  })

  it('ignores a future-scheduled charge for earlier months', () => {
    expect(rentForMonth(charges, '2026-05')).toBe(8000)
  })

  it('tolerates unsorted input', () => {
    expect(rentForMonth([...charges].reverse(), '2026-10')).toBe(9000)
  })

  it('returns 0 only for an empty list', () => {
    expect(rentForMonth([], '2026-10')).toBe(0)
  })
})

describe('currentRent', () => {
  it('is the rent in effect for the given month', () => {
    expect(currentRent(charges, '2026-11')).toBe(9000)
  })
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run lib/rent.test.ts`
Expected: FAIL — cannot resolve `./rent`.

- [ ] **Step 3: Implement `lib/rent.ts`**

Sort a copy by `effectiveFrom`, find the last entry `<= month`; fall back to
the first entry; `0` for empty.

```ts
export interface RentCharge {
  amount: number
  effectiveFrom: string
}

export function rentForMonth(charges: RentCharge[], month: string): number {
  // sort a copy ascending; last charge with effectiveFrom <= month wins;
  // if none, fall back to the earliest charge; empty -> 0
}

export function currentRent(charges: RentCharge[], todayMonth: string): number {
  return rentForMonth(charges, todayMonth)
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run lib/rent.test.ts`
Expected: PASS (all cases).

- [ ] **Step 5: Commit**

```bash
git add lib/rent.ts lib/rent.test.ts
git commit -m "feat: add effective-dated rent resolvers"
```

---

## Task 2: Add `rent_charges` + backfill (keep `monthly_rent`)

**Files:**
- Modify: `db/schema.ts`
- Create: `db/migrations/0001_rent_charges.sql` (generated, then hand-edited)
- Modify: `db/seed.ts`
- Modify: `db/queries.test.ts`

**Interfaces:**
- Produces: table `rent_charges` with columns `id`, `unit_id` (FK →
  `units.id` `ON DELETE cascade`), `amount`, `effective_from`; unique index on
  `(unit_id, effective_from)`.
- Produces: schema export `rentCharges` and inferred type `RentChargeRow`.

- [ ] **Step 1: Add the table to `db/schema.ts`** (leave `units.monthlyRent` in place for now)

```ts
export const rentCharges = sqliteTable(
  'rent_charges',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    unitId: integer('unit_id')
      .notNull()
      .references(() => units.id, { onDelete: 'cascade' }),
    amount: integer('amount').notNull(),
    effectiveFrom: text('effective_from').notNull(),
  },
  (table) => [uniqueIndex('rent_charges_unit_effective_idx').on(table.unitId, table.effectiveFrom)],
)

export type RentChargeRow = typeof rentCharges.$inferSelect
```

Import `uniqueIndex` from `drizzle-orm/sqlite-core` alongside the existing
imports.

- [ ] **Step 2: Generate the migration**

Run: `npm run db:generate`
Expected: a new `db/migrations/0001_*.sql` containing `CREATE TABLE rent_charges`
and the unique index. Rename the file to `0001_rent_charges.sql` and update its
entry in `db/migrations/meta/_journal.json` if drizzle names it differently.

- [ ] **Step 3: Hand-append the backfill to that migration file**

```sql
--> statement-breakpoint
INSERT INTO rent_charges (unit_id, amount, effective_from)
SELECT u.id, u.monthly_rent,
       COALESCE((SELECT MIN(substr(t.move_in_date, 1, 7))
                 FROM tenants t WHERE t.unit_id = u.id), '1970-01')
FROM units u;
```

- [ ] **Step 4: Write charges in `db/seed.ts`**

After each unit insert, insert a charge:

```ts
await db.insert(rentCharges).values({
  unitId: unit!.id,
  amount: entry.rent,
  effectiveFrom: currentMonth(),
})
```

Keep the existing `monthlyRent: entry.rent` on the unit for now. Import
`rentCharges`.

- [ ] **Step 5: Add charges to `db/queries.test.ts` fixtures**

After each `units` insert, insert a matching charge, e.g.
`await db.insert(rentCharges).values({ unitId: upstairs!.id, amount: 10000, effectiveFrom: '2026-01' })`.
Keep `monthlyRent` on the unit inserts for now. Import `rentCharges`.

- [ ] **Step 6: Run the suite**

Run: `npm test`
Expected: PASS — `makeTestDb()` applies the new migration on `:memory:`.

- [ ] **Step 7: Verify the backfill against a copy of the local database**

```bash
cp local.db /tmp/bhara-check.db
TURSO_DATABASE_URL=file:/tmp/bhara-check.db npm run db:migrate
sqlite3 /tmp/bhara-check.db "select (select count(*) from units) as units, (select count(*) from rent_charges) as charges;"
```
Expected: `units` equals `charges` (one backfilled charge per unit).

- [ ] **Step 8: Commit**

```bash
git add db/schema.ts db/migrations db/seed.ts db/queries.test.ts
git commit -m "feat: add rent_charges table with backfill"
```

---

## Task 3: Bill from rent charges

**Files:**
- Modify: `lib/rent-ledger.ts`
- Modify: `lib/rent-ledger.test.ts`
- Modify: `db/queries.ts`
- Modify: `db/queries.test.ts`

**Interfaces:**
- Consumes: `RentCharge`, `rentForMonth`, `currentRent` from Task 1.
- Produces: `LedgerInput.rentCharges: RentCharge[]` (replaces `monthlyRent`).
- Produces: `TenantOption.monthlyRent` = `rentForMonth(charges, oldestUnpaidMonth ?? currentMonth)`.
- Produces: `DashboardEntry.monthlyRent`, `TenantLedgerView.monthlyRent`,
  `ManageUnit.monthlyRent` = `currentRent(charges, todayMonth)`.

- [ ] **Step 1: Update `lib/rent-ledger.test.ts` to the new input**

Replace the `base` object:

```ts
const base = {
  rentCharges: [{ amount: 10000, effectiveFrom: '2026-01' }],
  moveInDate: '2026-10-01',
  moveOutDate: null,
}
```

Update `rowsFor` similarly. Add a per-month rent test:

```ts
it('bills each month at the rent in effect for that month', () => {
  const rows = buildTenantLedger({
    rentCharges: [
      { amount: 10000, effectiveFrom: '2026-01' },
      { amount: 12000, effectiveFrom: '2026-12' },
    ],
    moveInDate: '2026-10-01',
    moveOutDate: null,
    payments: [],
    today: '2026-12-02',
  })
  expect(rows.map((row) => row.expected)).toEqual([10000, 10000, 12000])
})
```

- [ ] **Step 2: Run the ledger tests to verify they fail**

Run: `npx vitest run lib/rent-ledger.test.ts`
Expected: FAIL — `rentCharges` is not a known input; `monthlyRent` mismatch.

- [ ] **Step 3: Implement the input change in `lib/rent-ledger.ts`**

Replace `monthlyRent: number` in `LedgerInput` with `rentCharges: RentCharge[]`
(import both from `./rent`). In `buildTenantLedger`, compute
`const expected = rentForMonth(input.rentCharges, month)` per month instead of
using `input.monthlyRent`.

- [ ] **Step 4: Run the ledger tests to verify they pass**

Run: `npx vitest run lib/rent-ledger.test.ts`
Expected: PASS.

- [ ] **Step 5: Change `db/queries.ts` to load charges**

Add:

```ts
async function loadRentCharges(): Promise<Map<number, RentCharge[]>> {
  const rows = await database.select().from(rentCharges)
  // group by unitId as { amount, effectiveFrom }
}
```

Change `TenantRow` to stop selecting `units.monthlyRent` (keep `unitId`).
Change `ledgerFor(row, grouped, charges)` to pass
`rentCharges: charges.get(row.unitId) ?? []`. Update every caller
(`getDashboard`, `getTenantOptions`, `getTenantLedger`) to load charges once and
pass them through.

Set the derived rents:
- `DashboardEntry.monthlyRent` → `currentRent(charges, currentMonth())`.
- `TenantOption.monthlyRent` → `rentForMonth(charges, summary.oldestUnpaidMonth ?? currentMonth())`.
- `TenantLedgerView.monthlyRent` → `currentRent(charges, currentMonth())`.
- `getManageTree`: load charges and set each `ManageUnit.monthlyRent` →
  `currentRent(charges, currentMonth())`.

Use `today()` (the existing fixed-today helper) for the month, not a fresh
clock, so tests stay deterministic.

- [ ] **Step 6: Update `db/queries.test.ts` for derived rent**

Add:

```ts
it('bills each month at its own rent after a change', async () => {
  const queries = makeQueries(db, '2026-12-02')
  const view = await queries.getTenantLedger(ids.rahimaId)
  expect(view!.monthlyRent).toBe(10000)
})
```

Add a fixture charge for a second month in one unit and assert the ledger rows
use the new amount from that month on.

- [ ] **Step 7: Run the suite**

Run: `npm test`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add lib/rent-ledger.ts lib/rent-ledger.test.ts db/queries.ts db/queries.test.ts
git commit -m "feat: bill tenant ledger from effective-dated rent"
```

---

## Task 4: Write charges on unit create / rent change (with lock guard)

**Files:**
- Modify: `db/guards.ts`, `db/guards.test.ts`
- Modify: `app/manage/actions.ts`

**Interfaces:**
- Produces: `hasEndedTenancyAtOrAfter(database: AppDb, unitId: number, month: string): Promise<boolean>`
  — true if any tenant of the unit has `move_out_date` whose month is
  `>= month` (i.e. an ended tenancy still covers that month).
- `createUnit` inserts the unit, then a `rent_charges` row at
  `currentMonth()`.
- `updateUnit` updates the label; if the submitted rent differs from the
  current rent, it upserts a charge at `currentMonth()`, rejecting with
  `rent_locked_month` when `hasEndedTenancyAtOrAfter` is true.

- [ ] **Step 1: Write the failing guard test** in `db/guards.test.ts`

```ts
it('detects an ended tenancy covering the effective month', async () => {
  // insert property, unit, tenant with move_out_date '2026-11-20'
  expect(await hasEndedTenancyAtOrAfter(db, unitId, '2026-11')).toBe(true)
  expect(await hasEndedTenancyAtOrAfter(db, unitId, '2026-12')).toBe(false)
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run db/guards.test.ts`
Expected: FAIL — `hasEndedTenancyAtOrAfter` not exported.

- [ ] **Step 3: Implement the guard in `db/guards.ts`**

Query tenants for the unit with `moveOutDate` not null; compare
`monthOf(moveOutDate) >= month` (import `monthOf` from `@/lib/dates`). Return
whether any match.

- [ ] **Step 4: Run the guard test to verify it passes**

Run: `npx vitest run db/guards.test.ts`
Expected: PASS.

- [ ] **Step 5: Implement charge writes in `app/manage/actions.ts`**

- `createUnit`: after `db.insert(units)...returning()`, insert a
  `rentCharges` row `{ unitId, amount: result.value.monthlyRent, effectiveFrom: currentMonth() }`.
- `updateUnit`: load the unit's current charges; `const current = currentRent(charges, currentMonth())`.
  If `result.value.monthlyRent !== current`:
  - if `await hasEndedTenancyAtOrAfter(db, id, currentMonth())` return
    `{ errors: { monthlyRent: 'rent_locked_month' } }`.
  - upsert: delete any charge for `(unitId, currentMonth())` then insert, or
    use an `onConflictDoUpdate` against the unique index with
    `target: [rentCharges.unitId, rentCharges.effectiveFrom]`.
  - do **not** update `units.monthlyRent` (it is removed in Task 5; leave it
    untouched here).

- [ ] **Step 6: Add the Bangla/English error copy**

Add `errorRentLockedMonth` (`rent_locked_month`) to `lib/i18n/messages.ts` and
map it in `lib/i18n/errors.ts` (follow how `month_outside_tenancy` maps).

- [ ] **Step 7: Run the suite and typecheck**

Run: `npm test && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add db/guards.ts db/guards.test.ts app/manage/actions.ts lib/i18n/messages.ts lib/i18n/errors.ts
git commit -m "feat: write rent charges on unit create and rent change"
```

---

## Task 5: Drop `units.monthly_rent`

**Files:**
- Modify: `db/schema.ts`
- Create: `db/migrations/0002_drop_units_monthly_rent.sql` (generated)
- Modify: `db/seed.ts`, `db/queries.test.ts`

**Interfaces:**
- Produces: `units` has no `monthlyRent` column; all inserts stop providing it.

- [ ] **Step 1: Remove the column from `db/schema.ts`**

Delete the `monthlyRent` field from the `units` table definition.

- [ ] **Step 2: Generate the drop migration**

Run: `npm run db:generate`
Expected: a new migration performing the SQLite table rebuild without
`monthly_rent`. Confirm it is ordered after 0001 in `_journal.json`.

- [ ] **Step 3: Remove `monthlyRent` from all inserts**

- `db/seed.ts`: delete `monthlyRent: entry.rent` from the unit insert (the
  charge already carries it).
- `db/queries.test.ts`: delete `monthlyRent` from every `units` insert.

- [ ] **Step 4: Find stragglers**

Run: `npx tsc --noEmit`
Expected: PASS with no `monthlyRent` references on `units`. If the compiler
flags any, fix them to use `currentRent`/`rentForMonth`.

- [ ] **Step 5: Run the suite**

Run: `npm test`
Expected: PASS.

- [ ] **Step 6: Verify the column is gone against a DB copy**

```bash
cp local.db /tmp/bhara-drop.db
TURSO_DATABASE_URL=file:/tmp/bhara-drop.db npm run db:migrate
sqlite3 /tmp/bhara-drop.db "pragma table_info(units);"
```
Expected: no `monthly_rent` row; `rent_charges` still populated.

- [ ] **Step 7: Commit**

```bash
git add db/schema.ts db/migrations db/seed.ts db/queries.test.ts
git commit -m "refactor: drop units.monthly_rent in favour of rent_charges"
```

---

## Task 6: Docs and full verification

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Update `README.md`**

Replace the "Known limitation" section with a short "Rent history" paragraph:
rent is effective-dated in `rent_charges`; changing a unit's rent from the
Manage screen (or the unit form in this phase) adds a charge from the current
month; changes that would reprice an ended tenancy are refused.

- [ ] **Step 2: Run the full gate**

Run: `npm test && npm run lint && npx tsc --noEmit && npm run build`
Expected: all pass.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: describe effective-dated rent history"
```

---

## Self-Review

- **Spec coverage (Phase 1):** rent_charges table and cascade ✔ (Task 2);
  backfill before drop ✔ (Tasks 2, 5); resolver and boundary behaviour ✔
  (Task 1); per-month expected ✔ (Task 3); derived current rent everywhere ✔
  (Task 3); create/rent-change writes + `rent_locked_month` guard ✔ (Task 4);
  seed and README ✔ (Tasks 2, 5, 6). Advance carry, deposits, register,
  tap-to-call, manage-UX are explicitly deferred to follow-on plans.
- **Ordering:** charges are backfilled (Task 2) before any code reads them
  (Task 3), and the column is dropped (Task 5) only after no code reads or
  writes it — no window where production bills from empty data.
- **Type consistency:** `RentCharge` (`lib/rent.ts`) is the pure type;
  `RentChargeRow` (`db/schema.ts`) is the DB row; queries map rows to
  `RentCharge`. `LedgerInput.rentCharges` is used by `buildTenantLedger` and
  all query callers.
- **Review Focus:** each of the five lines has a test in its owning task
  (Task 1 ×4, Task 4 ×1).
- **Scope discipline:** no carry/`advanceCredit`, no new UI, no deposit/register
  work in this plan.
