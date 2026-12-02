# Bhara Khata Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a Bangla-first, phone-first rent ledger that tracks which month each payment is for, when it was actually paid, and who is behind.

**Architecture:** Next.js 16 App Router with server components reading through one server-only query module, Server Actions for every write, and a dependency-free `lib/rent-ledger.ts` holding all dues math as pure, unit-tested functions. Drizzle + libSQL against a local file in development and Turso in production, reached through the same client factory. UI is Tailwind 4 with a small typed Bangla/English dictionary; no component library.

**Tech Stack:** next@16.5.0, react@19.3.1, typescript@5.9.3 (strict), tailwindcss@4.3.5, drizzle-orm@0.45.4, drizzle-kit@0.31.11, @libsql/client@0.18.0, vitest@5.1.2, eslint@10.16.0 + eslint-config-next@16.5.0.

**Spec:** `docs/superpowers/specs/2026-12-02-bhara-khata-design.md`

## Global Constraints

- Next.js **16.5.0**. Router file is `proxy.ts` exporting `export function proxy(request: NextRequest)`; `middleware.ts` is deprecated and must not be created. `proxy` always runs on Node.js and cannot set `runtime`.
- `cookies()`, `headers()`, `params`, and `searchParams` are **async** in Next 16 — always `await` them.
- `next lint` is removed. `npm run lint` runs `eslint .` with flat config (`eslint.config.mjs`). `next build` does not lint.
- Turbopack is the default for `dev` and `build`. Do not add a `webpack` key to `next.config.ts`.
- Money is integer BDT. `for_month` is `text` in `YYYY-MM`. Dates are `text` in `YYYY-MM-DD`. Bangla text is never stored in the database.
- All "today"/current-month decisions go through `lib/dates.ts` using `Asia/Dhaka`. Never call `new Date().toISOString().slice(0,10)` directly anywhere else.
- Every data page sets `export const dynamic = 'force-dynamic'`.
- All writes are Server Actions (`'use server'`). Client components import no DB code.
- Display defaults: Bangla language, Bangla numerals. Body text ≥ 16px, tap targets ≥ 44px. Every icon has a Bangla+English label.
- No code comments. No `any`. No `@ts-ignore`.
- Node ≥ 20.9.

## Review Focus

- **Bangla numerals and separators in amount input** — the mother will type `১০,০০০` or `১০০০০`. A plain `Number()` gives `NaN` and the payment silently fails. The input parser must accept Bangla digits, commas, and `৳`, and reject anything else with a visible Bangla error.
- **Payment for a month outside the tenancy** — a payment with `for_month` before `move_in_date` or after `move_out_date` must be rejected in validation, not stored and then dropped by the ledger. Dropping it loses money from every total.
- **Delete blocked by a foreign key** — deleting a unit or tenant that has payments must show a Bangla message ("এই ভাড়াটিয়ার পেমেন্ট আছে") and leave data intact, not throw a 500.
- **Zero, negative, and overpayment** — `0` and `-500` are rejected; paying more than the month's rent clamps that month's balance to 0 and does not spill into the next month.
- **Month boundary at midnight Dhaka time** — at 00:30 Dhaka on the 1st, `today` must be the 1st of the new month even though Vercel's clock is still on the previous UTC day.

---

## File Structure

```
package.json, tsconfig.json, next.config.ts, postcss.config.mjs,
eslint.config.mjs, vitest.config.ts, drizzle.config.ts, proxy.ts,
.env.example, .gitignore, README.md
app/
  layout.tsx            root layout: fonts, lang attr, shell
  globals.css           Tailwind 4 import + theme tokens
  page.tsx              dashboard
  login/page.tsx        PIN gate
  login/actions.ts      login/logout actions
  pay/page.tsx          record payment
  pay/actions.ts        recordPayment
  tenants/page.tsx      tenant list
  tenants/[id]/page.tsx month ledger
  tenants/[id]/actions.ts  deletePayment
  reports/page.tsx      outstanding report
  manage/page.tsx       properties + units + tenants
  manage/properties/[id]/page.tsx
  manage/units/[id]/page.tsx
  manage/tenants/[id]/page.tsx
  manage/actions.ts     CRUD actions
  actions.ts            setLang
components/
  app-shell.tsx   bottom-nav.tsx   lang-toggle.tsx
  status-badge.tsx   tenant-card.tsx   payment-form.tsx
  amount-input.tsx   tenant-picker.tsx   month-select.tsx
lib/
  dates.ts            month/date math, Dhaka clock
  rent-ledger.ts      pure dues engine
  validation.ts       payment + entity field parsing
  auth.ts             HMAC session sign/verify (pure)
  session.ts          cookie read/require (server-only)
  i18n/messages.ts    bn + en dictionaries, Lang type
  i18n/format.ts      taka/month/date/number formatting
  i18n/server.ts      getLang()/getDict() from cookie
db/
  schema.ts           drizzle tables
  client.ts           createDb(url, token) + db singleton
  queries.ts          all server-side reads, returns view types
  seed.ts             demo data
  migrations/         generated by drizzle-kit
```

---

### Task 1: Scaffold the app and toolchain

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.ts`, `.gitignore`, `.env.example`, `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `README.md`

**Interfaces:**
- Produces: `npm run dev`, `npm run build`, `npm test`, `npm run lint`, `@/*` path alias, `DHAKA_TZ` importable from `lib/dates.ts` in later tasks.

- [ ] **Step 1: Initialise git and install exact dependencies**

```bash
git init -b main
npm init -y
npm i next@16.5.0 react@19.3.1 react-dom@19.3.1 drizzle-orm@0.45.4 @libsql/client@0.18.0
npm i -D typescript@5.9.3 @types/node @types/react @types/react-dom \
  tailwindcss@4.3.5 @tailwindcss/postcss@4.3.5 postcss \
  eslint@10.16.0 eslint-config-next@16.5.0 drizzle-kit@0.31.11 \
  vitest@5.1.2 tsx
```

- [ ] **Step 2: Write `package.json` scripts**

```json
{
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "test": "vitest run",
    "test:watch": "vitest",
    "lint": "eslint .",
    "db:generate": "drizzle-kit generate",
    "db:migrate": "drizzle-kit migrate",
    "db:seed": "tsx db/seed.ts"
  }
}
```

- [ ] **Step 3: Configure TypeScript, PostCSS, ESLint, Vitest**

`tsconfig.json`: `strict: true`, `noUncheckedIndexedAccess: true`, `moduleResolution: "bundler"`, `plugins: [{ "name": "next" }]`, `paths: { "@/*": ["./*"] }`.

`postcss.config.mjs`:
```js
export default { plugins: { '@tailwindcss/postcss': {} } }
```

`eslint.config.mjs` uses `eslint-config-next`'s flat export (`FlatCompat` is not needed in eslint-config-next@16) and ignores `.next/**`, `local.db`.

`vitest.config.ts`:
```ts
import { defineConfig } from 'vitest/config'
export default defineConfig({
  test: { environment: 'node', include: ['lib/**/*.test.ts', 'db/**/*.test.ts'] },
})
```

`.env.example`: `APP_PIN=`, `TURSO_DATABASE_URL=`, `TURSO_AUTH_TOKEN=`.
`.gitignore`: `node_modules`, `.next`, `local.db*`, `.env*`, `!.env.example`, `.DS_Store`.

- [ ] **Step 4: Minimal app boot files**

`app/globals.css` is exactly:
```css
@import "tailwindcss";

@theme {
  --font-sans: var(--font-bangla), system-ui, sans-serif;
  --color-paid: oklch(0.62 0.15 150);
  --color-due: oklch(0.75 0.15 80);
  --color-overdue: oklch(0.58 0.19 25);
}

body { font-size: 1rem; line-height: 1.7; }
```
`app/layout.tsx` renders `<html lang="bn">` with `<body className="font-sans">{children}</body>`.
`app/page.tsx` renders `<main className="p-6 text-2xl">ভাড়া খাতা</main>`.

- [ ] **Step 5: Verify the scaffold**

Run: `npm run build`
Expected: succeeds with a route for `/`.
Run: `npm run lint`
Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "chore: scaffold Next.js 16 + Tailwind + Drizzle + Vitest"
```

---

### Task 2: Dhaka clock and month math

**Files:**
- Create: `lib/dates.ts`, `lib/dates.test.ts`

**Interfaces:**
- Produces:
```ts
export const DHAKA_TZ = 'Asia/Dhaka'
export function todayISO(now?: Date): string
export function monthOf(isoDate: string): string
export function currentMonth(now?: Date): string
export function addMonths(month: string, delta: number): string
export function monthsBetween(startMonth: string, endMonth: string): string[]
export function compareMonths(a: string, b: string): number
export function isValidMonth(value: string): boolean
export function isValidISODate(value: string): boolean
```
- Consumes: nothing.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from 'vitest'
import { addMonths, compareMonths, currentMonth, isValidISODate, isValidMonth, monthOf, monthsBetween, todayISO } from './dates'

describe('todayISO', () => {
  it('rolls to the next Dhaka day while UTC is still on the previous one', () => {
    expect(todayISO(new Date('2026-11-30T20:00:00Z'))).toBe('2026-12-01')
  })
  it('uses the Dhaka date late in the UTC day', () => {
    expect(todayISO(new Date('2026-12-01T18:00:00Z'))).toBe('2026-12-02')
  })
})

describe('month math', () => {
  it('extracts the month', () => expect(monthOf('2026-12-02')).toBe('2026-12'))
  it('derives the current month from the Dhaka clock', () =>
    expect(currentMonth(new Date('2026-11-30T20:00:00Z'))).toBe('2026-12'))
  it('can cross a year at month granularity, never via Date parsing', () => {
    expect(addMonths('2025-12', 1)).toBe('2026-01')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addMonths('2026-01', -13)).toBe('2024-12')
  })
  it('lists months inclusively across a year boundary', () =>
    expect(monthsBetween('2025-10', '2026-02')).toEqual(['2025-10','2025-11','2025-12','2026-01','2026-02']))
  it('lists a single month when start equals end', () =>
    expect(monthsBetween('2026-02', '2026-02')).toEqual(['2026-02']))
  it('returns nothing when the end precedes the start', () =>
    expect(monthsBetween('2026-03', '2026-02')).toEqual([]))
  it('compares months by value', () => {
    expect(compareMonths('2026-01', '2026-02')).toBe(-1)
    expect(compareMonths('2026-02', '2026-02')).toBe(0)
    expect(compareMonths('2026-03', '2026-02')).toBe(1)
  })
})

describe('validators', () => {
  it('rejects impossible or unpadded months', () => {
    expect(isValidMonth('2026-01')).toBe(true)
    expect(isValidMonth('2026-13')).toBe(false)
    expect(isValidMonth('2026-1')).toBe(false)
  })
  it('rejects impossible calendar dates', () => {
    expect(isValidISODate('2026-02-29')).toBe(false)
    expect(isValidISODate('2024-02-29')).toBe(true)
    expect(isValidISODate('2026-02-30')).toBe(false)
    expect(isValidISODate('02/12/2026')).toBe(false)
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run lib/dates.test.ts`
Expected: FAIL — cannot resolve `./dates`.

- [ ] **Step 3: Implement `lib/dates.ts`**

`todayISO` formats with `Intl.DateTimeFormat('en-CA', { timeZone: DHAKA_TZ, year: 'numeric', month: '2-digit', day: '2-digit' })` using `formatToParts` and assembling `YYYY-MM-DD`. Month arithmetic uses integer year/month math on parsed strings (never `new Date('2026-01')`, which shifts by timezone). `isValidISODate` parses the three numbers and checks the day round-trips against `Date.UTC(y, m-1, d)`.

- [ ] **Step 4: Verify pass**

Run: `npx vitest run lib/dates.test.ts`
Expected: 2 files, all tests PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/dates.ts lib/dates.test.ts && git commit -m "feat: Dhaka-time month math"
```

---

### Task 3: Build the per-month ledger

**Files:**
- Create: `lib/rent-ledger.ts`, `lib/rent-ledger.test.ts`

**Interfaces:**
- Consumes: `monthOf`, `monthsBetween`, `compareMonths`, `currentMonth` from `lib/dates.ts`.
- Produces:
```ts
export type MonthStatus = 'paid' | 'partial' | 'unpaid' | 'late'
export interface LedgerPayment { id: number; amount: number; forMonth: string; paidOn: string; note: string | null }
export interface LedgerRow {
  month: string
  expected: number
  paid: number
  balance: number
  paidOn: string | null
  isLate: boolean
  status: MonthStatus
  payments: LedgerPayment[]
}
export interface LedgerInput {
  monthlyRent: number
  moveInDate: string
  moveOutDate: string | null
  payments: LedgerPayment[]
  today: string
}
export function isPaymentLate(paidOn: string, forMonth: string): boolean
export function buildTenantLedger(input: LedgerInput): LedgerRow[]
```
- Row status precedence is fixed: `paid` when `balance === 0`; else `late` when `month < monthOf(today)` (an elapsed month still owed); else `partial` when `paid > 0`; else `unpaid`. `isLate` is true when any payment for that month has `monthOf(paidOn) > forMonth`. `paidOn` is the latest `paidOn` for that month.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from 'vitest'
import { buildTenantLedger, isPaymentLate, type LedgerPayment } from './rent-ledger'

const pay = (id: number, amount: number, forMonth: string, paidOn: string): LedgerPayment =>
  ({ id, amount, forMonth, paidOn, note: null })

const base = { monthlyRent: 10000, moveInDate: '2026-10-01', moveOutDate: null }

describe('isPaymentLate', () => {
  it('flags October rent paid in December', () => expect(isPaymentLate('2026-12-05', '2026-10')).toBe(true))
  it('does not flag a payment inside its month', () => expect(isPaymentLate('2026-10-31', '2026-10')).toBe(false))
  it('does not flag an early payment', () => expect(isPaymentLate('2026-09-28', '2026-10')).toBe(false))
})

describe('buildTenantLedger', () => {
  it('bills every month from move-in through the current month', () => {
    const rows = buildTenantLedger({ ...base, payments: [], today: '2026-12-02' })
    expect(rows.map(r => r.month)).toEqual(['2026-10', '2026-11', '2026-12'])
    expect(rows.every(r => r.expected === 10000 && r.balance === 10000)).toBe(true)
    expect(rows.map(r => r.status)).toEqual(['late', 'late', 'unpaid'])
  })

  it('marks an elapsed month partial when money arrived but not enough', () => {
    const rows = buildTenantLedger({ ...base, payments: [pay(1, 6000, '2026-10', '2026-10-05')], today: '2026-12-02' })
    expect(rows[0]).toMatchObject({ month: '2026-10', paid: 6000, balance: 4000, status: 'late', isLate: false, paidOn: '2026-10-05' })
  })

  it('marks a half-paid current month partial, not late', () => {
    const rows = buildTenantLedger({ ...base, payments: [pay(1, 5000, '2026-12', '2026-12-02')], today: '2026-12-02' })
    expect(rows[2]).toMatchObject({ month: '2026-12', paid: 5000, balance: 5000, status: 'partial' })
  })

  it('settles October when it is paid two months late, and keeps the late flag', () => {
    const rows = buildTenantLedger({ ...base, payments: [pay(1, 10000, '2026-10', '2026-12-05')], today: '2026-12-06' })
    expect(rows[0]).toMatchObject({ month: '2026-10', balance: 0, status: 'paid', isLate: true, paidOn: '2026-12-05' })
  })

  it('sums multiple partial payments in one month and takes the latest paid date', () => {
    const rows = buildTenantLedger({ ...base, payments: [pay(1, 4000, '2026-10', '2026-10-05'), pay(2, 6000, '2026-10', '2026-11-03')], today: '2026-12-02' })
    expect(rows[0]).toMatchObject({ paid: 10000, balance: 0, status: 'paid', isLate: true, paidOn: '2026-11-03' })
  })

  it('clamps an overpayment to one month and never spills into the next', () => {
    const rows = buildTenantLedger({ ...base, payments: [pay(1, 12000, '2026-10', '2026-10-05')], today: '2026-12-02' })
    expect(rows[0]).toMatchObject({ paid: 12000, balance: 0 })
    expect(rows[1]).toMatchObject({ month: '2026-11', paid: 0, balance: 10000 })
  })

  it('stops billing at the month of move-out but keeps arrears', () => {
    const rows = buildTenantLedger({ ...base, moveOutDate: '2026-11-20', payments: [], today: '2026-12-02' })
    expect(rows.map(r => r.month)).toEqual(['2026-10', '2026-11'])
    expect(rows.every(r => r.balance === 10000)).toBe(true)
  })

  it('ignores payments for months outside the tenancy', () => {
    const rows = buildTenantLedger({ ...base, payments: [pay(1, 10000, '2026-09', '2026-09-30')], today: '2026-12-02' })
    expect(rows.reduce((sum, r) => sum + r.paid, 0)).toBe(0)
  })

  it('returns no rows when move-out precedes move-in', () => {
    expect(buildTenantLedger({ ...base, moveOutDate: '2026-09-01', payments: [], today: '2026-12-02' })).toEqual([])
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run lib/rent-ledger.test.ts`
Expected: FAIL — cannot resolve `./rent-ledger`.

- [ ] **Step 3: Implement `lib/rent-ledger.ts`**

Compute `firstMonth = monthOf(moveInDate)`, `lastMonth = moveOutDate ? min(monthOf(moveOutDate), monthOf(today)) : monthOf(today)`, then `monthsBetween`. Group payments by `forMonth` into a `Map`. For each month, `paid = sum(group.amount)`, `balance = Math.max(0, expected - paid)`, `paidOn = latest paidOn in group ?? null`, `isLate = group.some(p => isPaymentLate(p.paidOn, p.forMonth))`, status per the precedence above.

- [ ] **Step 4: Verify pass**

Run: `npx vitest run lib/rent-ledger.test.ts`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/rent-ledger.ts lib/rent-ledger.test.ts && git commit -m "feat: per-month rent ledger"
```

---

### Task 4: Ledger summary, status, and ordering

**Files:**
- Modify: `lib/rent-ledger.ts`, `lib/rent-ledger.test.ts`

**Interfaces:**
- Produces:
```ts
export type TenantState = 'paid_up' | 'current_only' | 'behind'
export interface LedgerSummary {
  monthsBehind: number
  totalDue: number
  currentMonthDue: number
  lastPaidOn: string | null
  state: TenantState
  oldestUnpaidMonth: string | null
}
export function summariseLedger(rows: LedgerRow[], today: string): LedgerSummary
export interface OverdueSortable { monthsBehind: number; oldestUnpaidMonth: string | null; totalDue: number }
export function sortByOverdue<T extends OverdueSortable>(entries: T[]): T[]
```
- `monthsBehind` counts rows whose month is strictly before `monthOf(today)` and whose balance is > 0. `state` is `'behind'` when `monthsBehind > 0`, else `'current_only'` when `totalDue > 0`, else `'paid_up'`. Sort: `monthsBehind` desc, then `oldestUnpaidMonth` asc (null last), then `totalDue` desc.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from 'vitest'
import { buildTenantLedger, sortByOverdue, summariseLedger } from './rent-ledger'

const rowsFor = (payments: Parameters<typeof buildTenantLedger>[0]['payments'], today = '2026-12-02') =>
  buildTenantLedger({ monthlyRent: 10000, moveInDate: '2026-10-01', moveOutDate: null, payments, today })

describe('summariseLedger', () => {
  it('counts only elapsed unpaid months as behind', () => {
    const summary = summariseLedger(rowsFor([]), '2026-12-02')
    expect(summary).toEqual({
      monthsBehind: 2, totalDue: 30000, currentMonthDue: 10000,
      lastPaidOn: null, state: 'behind', oldestUnpaidMonth: '2026-10',
    })
  })

  it('does not turn a tenant behind for an unpaid current month', () => {
    const paid = [{ id: 1, amount: 10000, forMonth: '2026-10', paidOn: '2026-10-03', note: null },
                  { id: 2, amount: 10000, forMonth: '2026-11', paidOn: '2026-11-03', note: null }]
    expect(summariseLedger(rowsFor(paid), '2026-12-02')).toMatchObject({
      monthsBehind: 0, totalDue: 10000, currentMonthDue: 10000, state: 'current_only', oldestUnpaidMonth: '2026-12',
    })
  })

  it('reports paid up and the most recent paid date', () => {
    const paid = ['2026-10', '2026-11', '2026-12'].map((m, i) => ({ id: i + 1, amount: 10000, forMonth: m, paidOn: `${m}-03`, note: null }))
    expect(summariseLedger(rowsFor(paid), '2026-12-02')).toEqual({
      monthsBehind: 0, totalDue: 0, currentMonthDue: 0,
      lastPaidOn: '2026-12-03', state: 'paid_up', oldestUnpaidMonth: null,
    })
  })

  it('counts a partial elapsed month as behind', () => {
    const summary = summariseLedger(rowsFor([{ id: 1, amount: 4000, forMonth: '2026-10', paidOn: '2026-10-03', note: null }]), '2026-12-02')
    expect(summary).toMatchObject({ monthsBehind: 2, totalDue: 26000, oldestUnpaidMonth: '2026-10' })
  })
})

describe('sortByOverdue', () => {
  it('orders by months behind, then oldest debt, then amount', () => {
    const input = [
      { name: 'a', monthsBehind: 0, oldestUnpaidMonth: '2026-12', totalDue: 10000 },
      { name: 'b', monthsBehind: 2, oldestUnpaidMonth: '2026-10', totalDue: 20000 },
      { name: 'c', monthsBehind: 2, oldestUnpaidMonth: '2026-09', totalDue: 10000 },
      { name: 'd', monthsBehind: 2, oldestUnpaidMonth: '2026-09', totalDue: 5000 },
    ]
    expect(sortByOverdue(input).map(e => e.name)).toEqual(['c', 'd', 'b', 'a'])
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run lib/rent-ledger.test.ts`
Expected: FAIL — `summariseLedger is not a function`.

- [ ] **Step 3: Implement both functions**

`summariseLedger` uses `monthOf(today)` for the current month and iterates once. `sortByOverdue` returns a sorted copy (`[...entries]`), never mutates.

- [ ] **Step 4: Verify pass**

Run: `npx vitest run lib/rent-ledger.test.ts`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/rent-ledger.ts lib/rent-ledger.test.ts && git commit -m "feat: ledger summary and overdue ordering"
```

---

### Task 5: Bangla-first i18n and formatting

**Files:**
- Create: `lib/i18n/messages.ts`, `lib/i18n/format.ts`, `lib/i18n/format.test.ts`, `lib/i18n/server.ts`, `lib/i18n/index.ts`

**Interfaces:**
- Produces:
```ts
export type Lang = 'bn' | 'en'
export type Dict = typeof bn
export const bn: Dict
export const en: Dict
export function translate(lang: Lang): Dict
export function toBanglaDigits(value: string): string
export function formatTaka(amount: number, lang: Lang): string
export function formatMonth(month: string, lang: Lang): string
export function formatDate(iso: string, lang: Lang): string
export function statusLabel(status: MonthStatus, lang: Lang): string
export function tenantStateLabel(state: TenantState, lang: Lang): string
export function parseAmountInput(raw: string): number | null
export async function getLang(): Promise<Lang>
export function getDict(lang: Lang): Dict
```
- `formatTaka(12000,'bn') === '১২,০০০ টাকা'`, `formatTaka(12000,'en') === '৳12,000'`, `formatMonth('2026-10','bn') === 'অক্টোবর ২০২৬'`, `formatDate('2026-10-05','bn') === '৫ অক্টোবর ২০২৬'`, `formatDate('2026-10-05','en') === '5 October 2026'`.
- `parseAmountInput` accepts `'১০,০০০'`, `'10000'`, `'৳ ১০০০০'`, `' ১০ ০০০ '`; returns `null` for `''`, `'abc'`, `'-5'`. Never returns `NaN`.
- `getLang()` reads the `lang` cookie, defaulting to `'bn'`.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from 'vitest'
import { parseAmountInput, formatDate, formatMonth, formatTaka, toBanglaDigits } from './format'
import { bn, en } from './messages'

describe('dictionaries', () => {
  it('has the same keys in both languages and no blank strings', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(bn).sort())
    for (const value of [...Object.values(bn), ...Object.values(en)]) expect(String(value).trim()).not.toBe('')
  })
})

describe('toBanglaDigits', () => {
  it('maps every digit', () => expect(toBanglaDigits('0123456789')).toBe('০১২৩৪৫৬৭৮৯'))
})

describe('formatTaka', () => {
  it('uses Bangla numerals and taka in Bangla', () => expect(formatTaka(12000, 'bn')).toBe('১২,০০০ টাকা'))
  it('groups large amounts in lakhs', () => expect(formatTaka(120000, 'bn')).toBe('১,২০,০০০ টাকা'))
  it('uses a taka sign in English', () => expect(formatTaka(12000, 'en')).toBe('৳12,000'))
})

describe('formatMonth and formatDate', () => {
  it('names the month in Bangla with Bangla numerals', () => {
    expect(formatMonth('2026-10', 'bn')).toBe('অক্টোবর ২০২৬')
    expect(formatDate('2026-10-05', 'bn')).toBe('৫ অক্টোবর ২০২৬')
  })
  it('names the month in English', () => {
    expect(formatMonth('2026-10', 'en')).toBe('October 2026')
    expect(formatDate('2026-10-05', 'en')).toBe('5 October 2026')
  })
})

describe('parseAmountInput', () => {
  it('parses Bangla digits with separators and a taka sign', () => {
    expect(parseAmountInput('১০,০০০')).toBe(10000)
    expect(parseAmountInput('৳ ১০০০০')).toBe(10000)
    expect(parseAmountInput(' ১০ ০০০ ')).toBe(10000)
    expect(parseAmountInput('10000')).toBe(10000)
  })
  it('returns null instead of NaN for bad input', () => {
    for (const raw of ['', 'abc', '-5', '১০.ab']) expect(parseAmountInput(raw)).toBeNull()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run lib/i18n/format.test.ts`
Expected: FAIL — modules not found.

- [ ] **Step 3: Implement dictionaries and formatters**

`messages.ts` exports a flat `bn` object (~90 keys: nav labels, screen titles, field labels, status labels, error messages, manage labels) and an `en` object typed as `Dict`. `format.ts` implements Indian digit grouping (`last three, then pairs`) then maps to Bangla digits, and `parseAmountInput` strips `৳`, spaces, commas, maps Bangla digits to ASCII via a 10-char map, then validates `/^\d+$/`. `server.ts` imports `cookies` from `next/headers` and reads the `lang` cookie. `index.ts` re-exports messages + format.

- [ ] **Step 4: Verify pass**

Run: `npx vitest run lib/i18n/format.test.ts`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/i18n && git commit -m "feat: Bangla-first i18n and formatting"
```

---

### Task 6: Database schema, client, and migration

**Files:**
- Create: `db/schema.ts`, `db/client.ts`, `drizzle.config.ts`, `db/migrations/` (generated), `local.db` (generated, gitignored)

**Interfaces:**
- Produces: `properties`, `units`, `tenants`, `payments` tables; inferred row types `Property = typeof properties.$inferSelect`, `Unit`, `Tenant`, `Payment`; `createDb(url: string, authToken?: string)` returning a Drizzle instance bound to the schema; `db` singleton using `TURSO_DATABASE_URL ?? 'file:./local.db'`.

- [ ] **Step 1: Write `db/schema.ts`**

```ts
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const properties = sqliteTable('properties', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  type: text('type', { enum: ['building', 'tin_shed'] }).notNull(),
  address: text('address').notNull().default(''),
})

export const units = sqliteTable('units', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  propertyId: integer('property_id').notNull().references(() => properties.id, { onDelete: 'restrict' }),
  label: text('label').notNull(),
  monthlyRent: integer('monthly_rent').notNull(),
})

export const tenants = sqliteTable('tenants', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  unitId: integer('unit_id').notNull().references(() => units.id, { onDelete: 'restrict' }),
  name: text('name').notNull(),
  phone: text('phone'),
  moveInDate: text('move_in_date').notNull(),
  moveOutDate: text('move_out_date'),
})

export const payments = sqliteTable('payments', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  tenantId: integer('tenant_id').notNull().references(() => tenants.id, { onDelete: 'restrict' }),
  amount: integer('amount').notNull(),
  forMonth: text('for_month').notNull(),
  paidOn: text('paid_on').notNull(),
  note: text('note'),
}, (table) => [index('payments_tenant_month_idx').on(table.tenantId, table.forMonth)])
```

- [ ] **Step 2: Write `db/client.ts` and `drizzle.config.ts`**

`createDb(url, authToken)` calls `createClient({ url, authToken })` from `@libsql/client` and returns `drizzle(client, { schema })`. `db` is `createDb(process.env.TURSO_DATABASE_URL ?? 'file:./local.db', process.env.TURSO_AUTH_TOKEN)`.

`drizzle.config.ts`: `dialect: 'turso'`, `schema: './db/schema.ts'`, `out: './db/migrations'`, `dbCredentials: { url: process.env.TURSO_DATABASE_URL ?? 'file:./local.db', authToken: process.env.TURSO_AUTH_TOKEN }`.

- [ ] **Step 3: Generate and apply the migration**

```bash
npx drizzle-kit generate
npx drizzle-kit migrate
sqlite3 local.db ".tables"
```
Expected: one `0000_*.sql` in `db/migrations/`, and the table list shows `payments`, `properties`, `tenants`, `units` (plus `__drizzle_migrations`).

- [ ] **Step 4: Verify the build still passes with server code present**

Run: `npm run build`
Expected: succeeds.

- [ ] **Step 5: Commit**

```bash
git add db drizzle.config.ts && git commit -m "feat: Drizzle schema and libSQL client"
```

---

### Task 7: Server queries over an in-memory database

**Files:**
- Create: `db/queries.ts`, `db/testing.ts`, `db/queries.test.ts`

**Interfaces:**
- Consumes: `createDb` from `db/client.ts`; `buildTenantLedger`, `summariseLedger`, `sortByOverdue` from `lib/rent-ledger.ts`; `todayISO`, `currentMonth`, `monthOf` from `lib/dates.ts`.
- Produces:
```ts
export interface TenantOption { id: number; name: string; unitLabel: string; propertyName: string; monthlyRent: number; moveInDate: string; moveOutDate: string | null; oldestUnpaidMonth: string | null }
export interface DashboardEntry { tenantId: number; tenantName: string; propertyName: string; unitLabel: string; monthlyRent: number; summary: LedgerSummary }
export interface OutstandingEntry extends DashboardEntry { oldestUnpaidMonth: string | null }
export interface TenantLedgerView { tenantId: number; tenantName: string; phone: string | null; propertyName: string; unitLabel: string; monthlyRent: number; moveInDate: string; moveOutDate: string | null; rows: LedgerRow[]; summary: LedgerSummary }
export interface ManageProperty { id: number; name: string; type: 'building' | 'tin_shed'; address: string; units: { id: number; label: string; monthlyRent: number; tenants: { id: number; name: string; phone: string | null; moveInDate: string; moveOutDate: string | null }[] }[] }
export function makeQueries(db: AppDb, today?: string): {
  getDashboard(): Promise<DashboardEntry[]>
  getOutstanding(): Promise<OutstandingEntry[]>
  getTenantOptions(): Promise<TenantOption[]>
  getTenantLedger(tenantId: number): Promise<TenantLedgerView | null>
  getManageTree(): Promise<ManageProperty[]>
}
export const getDashboard: () => Promise<DashboardEntry[]>
export const getOutstanding: () => Promise<OutstandingEntry[]>
export const getTenantOptions: () => Promise<TenantOption[]>
export const getTenantLedger: (id: number) => Promise<TenantLedgerView | null>
export const getManageTree: () => Promise<ManageProperty[]>
```
- `AppDb` is exported from `db/client.ts` as `ReturnType<typeof createDb>`.
- `db/testing.ts` exports `async function makeTestDb(): Promise<AppDb>` that opens `:memory:`, runs the generated migrations with drizzle's `migrate`, and returns the db. It is test-only and must not import `process.env`.

- [ ] **Step 1: Write the failing tests**

Fixtures: property "Main Building"/building, units "২য় তলা" rent 10000 and "নিচ তলা" rent 8000, tenants Rahima (unit 1, move-in matching current month minus 2) and Karim (unit 2, moved out last month). Seeded with `today = '2026-12-02'` → move-in `'2026-10-01'`.

```ts
it('returns a dashboard entry per tenant with the ledger summary', async () => {
  const q = makeQueries(db, '2026-12-02')
  const entries = await q.getDashboard()
  expect(entries.map(e => e.tenantName).sort()).toEqual(['Karim', 'Rahima'])
  expect(entries.find(e => e.tenantName === 'Rahima')!.summary.state).toBe('behind')
})

it('sorts outstanding entries most-overdue first and keeps moved-out arrears', async () => {
  const outstanding = await makeQueries(db, '2026-12-02').getOutstanding()
  expect(outstanding[0]!.tenantName).toBe('Rahima')
  expect(outstanding.some(e => e.tenantName === 'Karim' && e.summary.totalDue > 0)).toBe(true)
})

it('prefills the oldest unpaid month for the payment form', async () => {
  const options = await makeQueries(db, '2026-12-02').getTenantOptions()
  expect(options.find(o => o.name === 'Rahima')!.oldestUnpaidMonth).toBe('2026-10')
})

it('builds a full month ledger for one tenant and returns null for an unknown id', async () => {
  const view = await makeQueries(db, '2026-12-02').getTenantLedger(rahemaId)
  expect(view!.rows.map(r => r.month)).toEqual(['2026-10', '2026-11', '2026-12'])
  expect(await makeQueries(db, '2026-12-02').getTenantLedger(9999)).toBeNull()
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run db/queries.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `db/queries.ts` and `db/testing.ts`**

Read tenants joined to units and properties; read all payments grouped by tenant; run `buildTenantLedger` + `summariseLedger` per tenant. `getOutstanding` filters `totalDue > 0` and calls `sortByOverdue`. `getTenantOptions` includes only active tenants (`moveOutDate === null`) for the payment picker, sorted by name; `oldestUnpaidMonth` comes from the summary. `getTenantLedger` includes moved-out tenants too. Every exported singleton function closes over `db` and `todayISO()`.

- [ ] **Step 4: Verify pass**

Run: `npx vitest run db/queries.test.ts`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add db/queries.ts db/testing.ts db/queries.test.ts && git commit -m "feat: server queries for dashboard, ledger, report"
```

---

### Task 8: PIN gate and session

**Files:**
- Create: `lib/auth.ts`, `lib/auth.test.ts`, `lib/session.ts`, `app/login/page.tsx`, `app/login/actions.ts`, `proxy.ts`
- Modify: `app/layout.tsx` (render shell later in Task 9; here just allow `/login`)

**Interfaces:**
- Produces:
```ts
export const AUTH_COOKIE = 'bk_auth'
export function signSession(expiresAt: number, secret: string): Promise<string>
export function verifySession(token: string | undefined, secret: string, now?: number): Promise<boolean>
export async function isAuthenticated(): Promise<boolean>
export async function requireSession(): Promise<void>
```
- `token` format is `${expiresAt}.${base64url(HMAC_SHA256(secret, String(expiresAt)))}`. `verifySession` returns false for missing/malformed/expired/tampered tokens and when `secret` is empty. HMAC uses Web Crypto (`crypto.subtle`), so it works in `proxy.ts` and server actions without Node-only APIs.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from 'vitest'
import { signSession, verifySession } from './auth'

const secret = 'correct horse battery staple'
const future = Date.now() + 60_000

describe('session signing', () => {
  it('accepts a token it signed', async () => {
    expect(await verifySession(await signSession(future, secret), secret)).toBe(true)
  })
  it('rejects a tampered expiry', async () => {
    const token = await signSession(future, secret)
    const [, sig] = token.split('.')
    expect(await verifySession(`${future + 1}.${sig}`, secret)).toBe(false)
  })
  it('rejects a different secret', async () => {
    expect(await verifySession(await signSession(future, secret), 'wrong')).toBe(false)
  })
  it('rejects an expired token', async () => {
    expect(await verifySession(await signSession(Date.now() - 1, secret), secret)).toBe(false)
  })
  it('rejects garbage and empty values', async () => {
    expect(await verifySession('authed=1', secret)).toBe(false)
    expect(await verifySession(undefined, secret)).toBe(false)
    expect(await verifySession(await signSession(future, ''), '')).toBe(false)
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run lib/auth.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement auth, session, login, and proxy**

`signSession` uses `crypto.subtle.importKey('raw', TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])` and base64url-encodes the signature. `verifySession` recomputes and compares in constant time over equal-length buffers.

`lib/session.ts`: `isAuthenticated()` awaits `cookies()`, reads `AUTH_COOKIE`, calls `verifySession(value, process.env.APP_PIN ?? '')`. `requireSession()` redirects to `/login` when false.

`app/login/actions.ts`:
```ts
'use server'
export interface LoginState { error: string | null }
export async function login(_prev: LoginState, formData: FormData): Promise<LoginState>
export async function logout(): Promise<void>
```
`login` waits 400ms, compares `String(formData.get('pin'))` to `process.env.APP_PIN` with a length-safe timing comparison, sets the 30-day `AUTH_COOKIE` (`httpOnly`, `sameSite: 'lax'`, `secure: process.env.NODE_ENV === 'production'`, `path: '/'`) on success and redirects to `/`; on failure returns `{ error: 'wrong_pin' }`.

`proxy.ts`:
```ts
import { NextResponse, type NextRequest } from 'next/server'
export async function proxy(request: NextRequest)
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] }
```
Redirects to `/login` when the cookie fails verification and the path isn't `/login`; redirects `/login` to `/` when already authenticated. Proxy only guards navigation — every data page also calls `requireSession()` so the cookie is never the sole check.

- [ ] **Step 4: Verify**

Run: `npx vitest run lib/auth.test.ts` → all PASS.
Run: `npm run build` → succeeds.
Manual: `APP_PIN=1234 npm run dev`, visit `/` → redirected to `/login`; wrong PIN → Bangla error; right PIN → dashboard.

- [ ] **Step 5: Commit**

```bash
git add lib/auth.ts lib/auth.test.ts lib/session.ts app/login proxy.ts && git commit -m "feat: HMAC-signed PIN session gate"
```

---

### Task 9: App shell, fonts, language toggle

**Files:**
- Create: `components/app-shell.tsx`, `components/bottom-nav.tsx`, `components/lang-toggle.tsx`, `app/actions.ts`
- Modify: `app/layout.tsx`, `app/globals.css`

**Interfaces:**
- Consumes: `getLang`, `translate` from i18n.
- Produces: `setLang(lang: Lang): Promise<void>` server action that sets the `lang` cookie (1 year) and `revalidatePath('/', 'layout')`; `<AppShell lang={lang} dict={dict}>{children}</AppShell>`.

- [ ] **Step 1: Implement the shell**

`app/layout.tsx` is `async`, loads Hind Siliguri via `next/font/google` with `subsets: ['bengali']`, does `const lang = await getLang()`, and renders `<html lang={lang}><body className={hind.variable + ' font-sans'}><AppShell .../></body></html>`. `<html>` gets `data-scroll-behavior="smooth"`.

`app-shell.tsx`: sticky header with app name (ভাড়া খাতা / Bhara Khata), a `manage` link, and `LangToggle`. `<main className="mx-auto w-full max-w-3xl px-4 pb-28 pt-4">{children}</main>`. Bottom nav is `fixed inset-x-0 bottom-0 md:static md:max-w-3xl md:mx-auto` with four links.

`bottom-nav.tsx` uses `usePathname()` to highlight the active route; each item has an SVG icon (24px) and a text label, min height 56px. Items: `/` ড্যাশবোর্ড/Dashboard, `/pay` টাকা জমা/Record, `/tenants` ভাড়াটিয়া/Tenants, `/reports` রিপোর্ট/Reports.

`lang-toggle.tsx` is a client component with two buttons (বাংলা / English) calling `setLang` inside `startTransition`.

- [ ] **Step 2: Handle the unauthenticated shell**

`AppShell` renders only `{children}` when the path is `/login`, so the nav never appears on the login screen.

- [ ] **Step 3: Verify**

Run: `npm run build` → succeeds.
Manual: toggle language; reload; Bangla persists; body font renders Bengali correctly (no fallback boxes); nav is reachable one-handed and every item has a visible label.

- [ ] **Step 4: Commit**

```bash
git add app components && git commit -m "feat: app shell, bottom nav, language toggle"
```

---

### Task 10: Dashboard

**Files:**
- Create: `components/status-badge.tsx`, `components/tenant-card.tsx`, `components/money.tsx`
- Modify: `app/page.tsx`

**Interfaces:**
- Consumes: `getDashboard`, `getLang`/`translate`, `formatTaka`, `statusLabel`, `tenantStateLabel`.
- Produces: `<StatusBadge state: TenantState, lang: Lang />`, `<Money amount: number, lang: Lang />`, `<TenantCard entry: DashboardEntry, lang: Lang, dict: Dict />`.

- [ ] **Step 1: Implement the dashboard**

`app/page.tsx`: `export const dynamic = 'force-dynamic'`; `await requireSession()`; `const entries = await getDashboard()`; `const outstanding = entries.filter(e => e.summary.totalDue > 0)`; headline uses `formatTaka(sum of totalDue)`.

A prominent "টাকা জমা করুন" link to `/pay` sits at the top, 56px tall, full width.

Cards render below `md` (`md:hidden`) and a table renders at `md:` (`hidden md:block`). Card contents: tenant name (text-lg font-semibold), unit + property (text-base text-gray-600), status badge, `বাকি: ৳amount`, `N মাস পিছিয়ে` when behind. Left border colour: `border-l-4 border-paid` / `border-due` / `border-overdue`.

`StatusBadge` maps `paid_up` → green, `current_only` → amber, `behind` → red, and always includes the label text (never colour alone). For accessibility, include `aria-label` with the same text.

Empty state: "এখনও কোনো ভাড়াটিয়া নেই" with a link to `/manage`.

- [ ] **Step 2: Verify against real states**

Seed three temporary tenants through `/manage` (Task 14 not built yet — use `sqlite3` inserts or temporarily run the seed from Task 15 if it exists): one paid up, one current-only, one two months behind. Confirm green/amber/red, correct Bangla numerals, card layout at 390px width and table at 900px.

Run: `npm run build` → succeeds.

- [ ] **Step 3: Commit**

```bash
git add app/page.tsx components && git commit -m "feat: colour-coded dashboard"
```

---

### Task 11: Record a payment

**Files:**
- Create: `lib/validation.ts`, `lib/validation.test.ts`, `components/amount-input.tsx`, `components/tenant-picker.tsx`, `components/month-select.tsx`, `components/payment-form.tsx`, `app/pay/page.tsx`, `app/pay/actions.ts`

**Interfaces:**
- Consumes: `parseAmountInput`, `getTenantOptions`, `makeQueries`-backed validation context, `todayISO`.
- Produces:
```ts
export interface PaymentInput { tenantId: number; amount: number; forMonth: string; paidOn: string; note: string | null }
export type FieldErrors = Partial<Record<'tenantId' | 'amount' | 'forMonth' | 'paidOn' | 'note', string>>
export interface PaymentContext { todayMonth: string; moveInDate: string; moveOutDate: string | null }
export function validatePayment(raw: { tenantId: string; amount: string; forMonth: string; paidOn: string; note: string }, ctx: PaymentContext): { ok: true; value: PaymentInput } | { ok: false; errors: FieldErrors }
export async function recordPayment(prev: PaymentFormState, formData: FormData): Promise<PaymentFormState>
```
- Error codes (translated in the component): `tenant_required`, `amount_required`, `amount_invalid`, `month_invalid`, `month_outside_tenancy`, `month_after_current`, `date_invalid`, `date_after_month`, `note_too_long`.

- [ ] **Step 1: Write the failing validation tests**

```ts
const ctx = { todayMonth: '2026-12', moveInDate: '2026-10-01', moveOutDate: null }
const good = { tenantId: '1', amount: '১০,০০০', forMonth: '2026-10', paidOn: '2026-12-05', note: '' }

it('parses Bangla numerals and a comma separator', () => {
  const result = validatePayment(good, ctx)
  expect(result.ok && result.value.amount).toBe(10000)
})
it('rejects zero, negative and garbage amounts', () => {
  for (const amount of ['0', '-500', 'abc', '']) {
    const result = validatePayment({ ...good, amount }, ctx)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.amount).toMatch(/amount_/)
  }
})
it('rejects a month before move-in and a month after the current month', () => {
  expect(validatePayment({ ...good, forMonth: '2026-09' }, ctx).ok).toBe(false)
  expect(validatePayment({ ...good, forMonth: '2027-01' }, ctx).ok).toBe(false)
})
it('rejects a month after move-out', () => {
  const result = validatePayment({ ...good, forMonth: '2026-12' }, { ...ctx, moveOutDate: '2026-11-15' })
  expect(result.ok).toBe(false)
})
it('rejects a paid_on before the paid month began', () => {
  expect(validatePayment({ ...good, paidOn: '2026-09-30' }, ctx).ok).toBe(false)
})
it('accepts a paid_on after the month it pays for', () => {
  expect(validatePayment(good, ctx).ok).toBe(true)
})
it('rejects a note longer than 200 characters', () => {
  expect(validatePayment({ ...good, note: 'ক'.repeat(201) }, ctx).ok).toBe(false)
})
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run lib/validation.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement validation**

`validatePayment` parses with `parseAmountInput`, requires a positive integer, validates month/date shapes with `lib/dates.ts`, and enforces `moveInMonth <= forMonth <= min(todayMonth, moveOutMonth)`. `paidOn` must be a real ISO date on or after the first day of `forMonth`.

- [ ] **Step 4: Verify validation passes**

Run: `npx vitest run lib/validation.test.ts`
Expected: all PASS.

- [ ] **Step 5: Build the form and action**

`app/pay/page.tsx` (`force-dynamic`, `requireSession`) loads `getTenantOptions()` and renders `<PaymentForm options={...} lang today />`.

`PaymentForm` is a client component using `useActionState(recordPayment, initialState)`. Tenant picker is a native `<select>` styled at 48px height with a text filter above it (no custom combobox). Amount input is `inputMode="decimal"`, prefilled from the selected tenant's `monthlyRent`, and accepts Bangla digits. Month select lists the 24 months ending at the current month, defaulting to the selected tenant's `oldestUnpaidMonth ?? current month`. Date input is `type="date"`, defaults to `todayISO()` (props, not client clock). Note is a `<textarea maxLength={200}>`.

`recordPayment` validates, inserts into `payments`, and on success `revalidatePath('/')` + `revalidatePath('/tenants')` + `redirect('/')`. On failure returns `{ errors }` with the submitted raw values preserved. Any tenant switch resets the amount prefill to that unit's rent via `useEffect` keyed on tenant id.

- [ ] **Step 6: Verify**

Run: `npm run build` → succeeds.
Manual: record `১০,০০০` for an elapsed month → dashboard updates, colour changes. Submit `0`, `-5`, a month before move-in, and a future month → each shows a Bangla field error and stores nothing.

- [ ] **Step 7: Commit**

```bash
git add lib/validation.ts lib/validation.test.ts app/pay components/*.tsx && git commit -m "feat: record payment with validated Bangla amount input"
```

---

### Task 12: Tenant ledger page and payment deletion

**Files:**
- Create: `app/tenants/page.tsx`, `app/tenants/[id]/page.tsx`, `app/tenants/[id]/actions.ts`
- Modify: `components/payment-form.tsx` (reuse nothing; new delete button component inline)

**Interfaces:**
- Consumes: `getDashboard`, `getTenantLedger`.
- Produces: `deletePayment(formData: FormData): Promise<void>` action.

- [ ] **Step 1: Tenant list**

`app/tenants/page.tsx` (`force-dynamic`, `requireSession`) lists active tenants first, then moved-out tenants under a Bangla heading "চলে গেছেন". Each row links to `/tenants/[id]` and shows name, unit, state, and amount due.

- [ ] **Step 2: Month ledger**

`app/tenants/[id]/page.tsx`: `const { id } = await params`; `const view = await getTenantLedger(Number(id))`; `if (!view) notFound()`. Header shows name, phone, property/unit, rent, move-in/out dates, and summary (`মোট বাকি`, `মাস পিছিয়ে`). Table columns: মাস / পাওনা / জমা / তারিখ / অবস্থা. Every row is present from move-in to now, including fully-paid ones. A late payment gets a small "দেরিতে" tag next to its date. Under `md` the same rows render as stacked blocks.

Each paid month expands (native `<details>`) to list its payments with amount, paid date, note, and a delete button. Delete posts to `deletePayment` with the payment id and the tenant id, revalidates `/tenants/[id]`, `/`, and `/reports`.

- [ ] **Step 3: Verify**

Run: `npm run build` → succeeds.
Manual: a tenant who paid October in December shows October as paid with "দেরিতে"; deleting the payment restores the October balance and the dashboard turns red.

- [ ] **Step 4: Commit**

```bash
git add app/tenants && git commit -m "feat: tenant month ledger and payment deletion"
```

---

### Task 13: Outstanding report

**Files:**
- Modify: `app/reports/page.tsx`

**Interfaces:**
- Consumes: `getOutstanding`, `sortByOverdue` (already applied in the query).

- [ ] **Step 1: Implement the report**

`app/reports/page.tsx` (`force-dynamic`, `requireSession`). One headline card: total dues (`sum of totalDue`). Below it, every entry with `totalDue > 0`, already sorted most-overdue first. Each row: tenant, unit/property, `N মাস পিছিয়ে`, amount, oldest unpaid month (`formatMonth`). A moved-out tenant is marked "চলে গেছেন" and stays in the list. Empty state: "কোনো বাকি নেই".

- [ ] **Step 2: Verify**

Run: `npm run build` → succeeds.
Manual: totals equal the dashboard headline; order matches monthsBehind; a moved-out tenant with arrears is listed.

- [ ] **Step 3: Commit**

```bash
git add app/reports && git commit -m "feat: outstanding report"
```

---

### Task 14: Manage properties, units and tenants

**Files:**
- Create: `app/manage/page.tsx`, `app/manage/properties/[id]/page.tsx`, `app/manage/units/[id]/page.tsx`, `app/manage/tenants/[id]/page.tsx`, `app/manage/actions.ts`, `lib/entity-validation.ts`, `lib/entity-validation.test.ts`

**Interfaces:**
- Consumes: `getManageTree`, `isValidISODate`, `parseAmountInput`.
- Produces:
```ts
export function validateProperty(raw: { name: string; type: string; address: string }): { ok: true; value: { name: string; type: 'building' | 'tin_shed'; address: string } } | { ok: false; errors: Record<string, string> }
export function validateUnit(raw: { label: string; monthlyRent: string }): { ok: true; value: { label: string; monthlyRent: number } } | { ok: false; errors: Record<string, string> }
export function validateTenant(raw: { name: string; phone: string; moveInDate: string; moveOutDate: string }): { ok: true; value: { name: string; phone: string | null; moveInDate: string; moveOutDate: string | null } } | { ok: false; errors: Record<string, string> }
```
Actions: `createProperty`, `updateProperty`, `createUnit` (takes propertyId), `updateUnit`, `createTenant` (takes unitId), `updateTenant`, `moveOutTenant` (sets `moveOutDate` to today), `deletePayment` lives in Task 12.

- [ ] **Step 1: Write the failing validation tests**

```ts
it('requires a property name and a known type', () => {
  expect(validateProperty({ name: ' ', type: 'building', address: '' }).ok).toBe(false)
  expect(validateProperty({ name: 'মূল ভবন', type: 'castle', address: '' }).ok).toBe(false)
})
it('parses a Bangla rent and rejects zero', () => {
  expect(validateUnit({ label: '২য় তলা', monthlyRent: '১০,০০০' })).toEqual({ ok: true, value: { label: '২য় তলা', monthlyRent: 10000 } })
  expect(validateUnit({ label: '২য় তলা', monthlyRent: '০' }).ok).toBe(false)
})
it('rejects a move-out before move-in', () => {
  expect(validateTenant({ name: 'রহিমা', phone: '', moveInDate: '2026-10-01', moveOutDate: '2026-09-01' }).ok).toBe(false)
})
it('normalises an empty phone to null', () => {
  const result = validateTenant({ name: 'রহিমা', phone: '  ', moveInDate: '2026-10-01', moveOutDate: '' })
  expect(result.ok && result.value.phone).toBeNull()
})
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run lib/entity-validation.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement validation and screens**

`/manage` lists properties as cards; each property expands to its units, each unit to its tenants. Add buttons open inline forms (native `<details>` or a route, no nested modals). Every form posts a Server Action with `useActionState`, renders its Bangla field errors, and revalidates `/manage` and `/`.

Deletes: property and unit cards show a delete button only when they have no children; tenant cards show "চলে গেছেন" + date when `moveOutDate` is set, else a "স্থানান্তর" (move out) button. When a delete is attempted against a row that has payments, the action catches the libSQL foreign-key error and returns `{ error: 'has_children' }`, which the UI renders as "এই ভাড়াটিয়ার পেমেন্ট আছে, মুছে ফেলা যাবে না।"

- [ ] **Step 4: Verify**

Run: `npx vitest run lib/entity-validation.test.ts` → all PASS.
Manual: add a property, unit and tenant; edit rent; move a tenant out; attempt to delete a tenant with payments → Bangla error, no 500; delete an empty unit → succeeds.

- [ ] **Step 5: Commit**

```bash
git add app/manage lib/entity-validation.ts lib/entity-validation.test.ts && git commit -m "feat: manage properties, units and tenants"
```

---

### Task 15: Demo seed

**Files:**
- Create: `db/seed.ts`

**Interfaces:**
- Consumes: `createDb`, `db/schema`, `addMonths`, `currentMonth`, `todayISO`.
- Produces: `npm run db:seed` that wipes and re-inserts demo data against `TURSO_DATABASE_URL ?? 'file:./local.db'`.

- [ ] **Step 1: Implement the seed**

Relative to the current Dhaka month `M`: `m1 = addMonths(M,-1)`, `m2 = addMonths(M,-2)`, `m3 = addMonths(M,-3)`.

- Property "মূল ভবন" (building) with units "দোতলা" (12000) and "নিচতলা" (9000).
- Property "টিন শেড ১" (tin_shed) with units "রুম এ" (6000) and "রুম বি" (6000).
- Rahima on দোতলা, moved in at `m3-01`: paid `m3`, `m2`, `m1` and `M` in full on time → green.
- Karim on নিচতলা, moved in at `m3-01`: paid `m3` and `m2`; `m1` half-paid (4500) this month → red, partial month visible.
- Salma on রুম এ, moved in at `m3-01`: paid `m3` late (during `m2`), `m2` and `m1` on time; `M` unpaid → amber, one late payment visible.
- Jasim on রুম বি, moved in at `m2-01`, `moveOutDate` = `m1-15`: paid `m2` only → appears in the report as moved out with `m1` arrears.

Deletes all rows first in FK-safe order (`payments`, `tenants`, `units`, `properties`). Prints a Bangla summary of what was created.

- [ ] **Step 2: Verify**

```bash
npm run db:seed
```
Expected: prints four tenants created; `sqlite3 local.db "select count(*) from payments"` returns the expected count.
Run the app: dashboard shows green, amber, and red cards; `/reports` shows Karim and Jasim with arrears; `/tenants/<Rahima>` shows four paid rows including one "দেরিতে".

- [ ] **Step 3: Commit**

```bash
git add db/seed.ts && git commit -m "feat: demo seed covering every ledger state"
```

---

### Task 16: Docs and full verification

**Files:**
- Modify: `README.md`, `AGENTS.md` (append the version-matched Next.js agent-docs block only if `npx @next/codemod agents-md` was run)

- [ ] **Step 1: Write the README**

Cover: what the app is, the `for_month` vs `paid_on` rule, setup (`npm i`, copy `.env.example`, `APP_PIN`, `npm run db:migrate`, `npm run db:seed`, `npm run dev`), Turso for production (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `drizzle-kit migrate`), Vercel deployment, the PIN gate, the fixed-rent limitation, and how to run tests.

- [ ] **Step 2: Run every check**

```bash
npm test
npm run lint
npx tsc --noEmit
npm run build
```
Expected: tests pass, lint clean, no type errors, build succeeds.

- [ ] **Step 3: Seed-and-click smoke test**

Run `npm run db:seed && APP_PIN=1234 npm run dev`, then against `http://localhost:3000`: log in, confirm dashboard colours, record a Bangla-numeral payment, open a tenant ledger, delete that payment, check `/reports` ordering, add a tenant in `/manage`, toggle to English and back. Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add README.md && git commit -m "docs: setup, deployment, and ledger rules"
```

---

## Self-Review

**Spec coverage:** dashboard (Task 10), tenant ledger (Task 12), record payment with partials (Tasks 11, 3), partial payments (Task 3/11), outstanding report (Task 13), Bangla-first i18n + numerals (Task 5, 9), mobile-first cards + bottom nav + 44px targets (Tasks 9, 10, 12), PIN gate (Task 8), pure tested dues logic (Tasks 3, 4), shared-module rule (queries call the ledger, nothing recomputes), Drizzle/Turso (Tasks 6, 7), add/edit properties-units-tenants (Task 14), seed (Task 15). Every Review Focus line has a test: amount parsing (Task 5, 11), month outside tenancy (Task 3, 11), FK delete (Task 14), zero/negative/overpayment (Tasks 3, 11, 14), Dhaka boundary (Task 2).

**Type consistency:** `LedgerRow`/`LedgerSummary` defined once in Task 3/4 and imported everywhere. `DashboardEntry.summary` is `LedgerSummary`; `OutstandingEntry` adds `oldestUnpaidMonth`. `AppDb` is exported from `db/client.ts` and used by `db/testing.ts`. `MonthStatus` and `TenantState` are the single source for badge/status labels. `Lang`/`Dict` come only from `lib/i18n`.
