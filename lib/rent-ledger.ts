import { compareMonths, monthOf, monthsBetween } from './dates'
import { rentForMonth, type RentCharge } from './rent'

export type MonthStatus = 'paid' | 'partial' | 'unpaid' | 'late'

export interface LedgerPayment {
  id: number
  amount: number
  forMonth: string
  paidOn: string
  note: string | null
}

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
  rentCharges: RentCharge[]
  moveInDate: string
  moveOutDate: string | null
  payments: LedgerPayment[]
  today: string
}

export function isPaymentLate(paidOn: string, forMonth: string): boolean {
  return compareMonths(monthOf(paidOn), forMonth) > 0
}

function latestPaidOn(payments: LedgerPayment[]): string | null {
  return payments.reduce<string | null>(
    (latest, payment) => (latest === null || payment.paidOn > latest ? payment.paidOn : latest),
    null,
  )
}

function statusFor(month: string, todayMonth: string, paid: number, balance: number): MonthStatus {
  if (balance === 0) return 'paid'
  if (compareMonths(month, todayMonth) < 0) return 'late'
  if (paid > 0) return 'partial'
  return 'unpaid'
}

export type TenantState = 'paid_up' | 'current_only' | 'behind'

export interface LedgerSummary {
  monthsBehind: number
  totalDue: number
  currentMonthDue: number
  lastPaidOn: string | null
  state: TenantState
  oldestUnpaidMonth: string | null
}

export function summariseLedger(rows: LedgerRow[], today: string): LedgerSummary {
  const todayMonth = monthOf(today)
  let monthsBehind = 0
  let totalDue = 0
  let currentMonthDue = 0
  let lastPaidOn: string | null = null
  let oldestUnpaidMonth: string | null = null

  for (const row of rows) {
    totalDue += row.balance
    if (row.month === todayMonth) currentMonthDue = row.balance

    if (row.balance > 0) {
      if (compareMonths(row.month, todayMonth) < 0) monthsBehind += 1
      if (oldestUnpaidMonth === null || row.month < oldestUnpaidMonth) oldestUnpaidMonth = row.month
    }

    if (row.paidOn !== null && (lastPaidOn === null || row.paidOn > lastPaidOn)) {
      lastPaidOn = row.paidOn
    }
  }

  const state: TenantState =
    monthsBehind > 0 ? 'behind' : totalDue > 0 ? 'current_only' : 'paid_up'

  return { monthsBehind, totalDue, currentMonthDue, lastPaidOn, state, oldestUnpaidMonth }
}

export interface OverdueSortable {
  monthsBehind: number
  oldestUnpaidMonth: string | null
  totalDue: number
}

export function sortByOverdue<T extends OverdueSortable>(entries: T[]): T[] {
  return [...entries].sort((a, b) => {
    if (a.monthsBehind !== b.monthsBehind) return b.monthsBehind - a.monthsBehind

    if (a.oldestUnpaidMonth !== b.oldestUnpaidMonth) {
      if (a.oldestUnpaidMonth === null) return 1
      if (b.oldestUnpaidMonth === null) return -1
      return a.oldestUnpaidMonth < b.oldestUnpaidMonth ? -1 : 1
    }

    return b.totalDue - a.totalDue
  })
}

export function buildTenantLedger(input: LedgerInput): LedgerRow[] {
  const todayMonth = monthOf(input.today)
  const firstMonth = monthOf(input.moveInDate)
  const moveOutMonth = input.moveOutDate ? monthOf(input.moveOutDate) : null
  const lastMonth =
    moveOutMonth !== null && compareMonths(moveOutMonth, todayMonth) < 0 ? moveOutMonth : todayMonth

  const months = monthsBetween(firstMonth, lastMonth)
  if (months.length === 0) return []

  const paymentsByMonth = new Map<string, LedgerPayment[]>()
  for (const payment of input.payments) {
    const group = paymentsByMonth.get(payment.forMonth)
    if (group) group.push(payment)
    else paymentsByMonth.set(payment.forMonth, [payment])
  }

  return months.map((month) => {
    const payments = paymentsByMonth.get(month) ?? []
    const paid = payments.reduce((sum, payment) => sum + payment.amount, 0)
    const expected = rentForMonth(input.rentCharges, month)
    const balance = Math.max(0, expected - paid)

    return {
      month,
      expected,
      paid,
      balance,
      paidOn: latestPaidOn(payments),
      isLate: payments.some((payment) => isPaymentLate(payment.paidOn, payment.forMonth)),
      status: statusFor(month, todayMonth, paid, balance),
      payments,
    }
  })
}
