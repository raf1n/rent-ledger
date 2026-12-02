import { compareMonths, monthOf, monthsBetween } from './dates'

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
  monthlyRent: number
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
    const balance = Math.max(0, input.monthlyRent - paid)

    return {
      month,
      expected: input.monthlyRent,
      paid,
      balance,
      paidOn: latestPaidOn(payments),
      isLate: payments.some((payment) => isPaymentLate(payment.paidOn, payment.forMonth)),
      status: statusFor(month, todayMonth, paid, balance),
      payments,
    }
  })
}
