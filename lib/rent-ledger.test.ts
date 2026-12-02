import { describe, expect, it } from 'vitest'
import { buildTenantLedger, isPaymentLate, type LedgerPayment } from './rent-ledger'

const pay = (id: number, amount: number, forMonth: string, paidOn: string): LedgerPayment => ({
  id,
  amount,
  forMonth,
  paidOn,
  note: null,
})

const base = { monthlyRent: 10000, moveInDate: '2026-10-01', moveOutDate: null }

describe('isPaymentLate', () => {
  it('flags October rent paid in December', () => {
    expect(isPaymentLate('2026-12-05', '2026-10')).toBe(true)
  })

  it('does not flag a payment inside its month', () => {
    expect(isPaymentLate('2026-10-31', '2026-10')).toBe(false)
  })

  it('does not flag an early payment', () => {
    expect(isPaymentLate('2026-09-28', '2026-10')).toBe(false)
  })
})

describe('buildTenantLedger', () => {
  it('bills every month from move-in through the current month', () => {
    const rows = buildTenantLedger({ ...base, payments: [], today: '2026-12-02' })
    expect(rows.map((row) => row.month)).toEqual(['2026-10', '2026-11', '2026-12'])
    expect(rows.every((row) => row.expected === 10000 && row.balance === 10000)).toBe(true)
    expect(rows.map((row) => row.status)).toEqual(['late', 'late', 'unpaid'])
  })

  it('marks an elapsed month partial when money arrived but not enough', () => {
    const rows = buildTenantLedger({
      ...base,
      payments: [pay(1, 6000, '2026-10', '2026-10-05')],
      today: '2026-12-02',
    })
    expect(rows[0]).toMatchObject({
      month: '2026-10',
      paid: 6000,
      balance: 4000,
      status: 'late',
      isLate: false,
      paidOn: '2026-10-05',
    })
  })

  it('marks a half-paid current month partial, not late', () => {
    const rows = buildTenantLedger({
      ...base,
      payments: [pay(1, 5000, '2026-12', '2026-12-02')],
      today: '2026-12-02',
    })
    expect(rows[2]).toMatchObject({
      month: '2026-12',
      paid: 5000,
      balance: 5000,
      status: 'partial',
    })
  })

  it('settles October when it is paid two months late and keeps the late flag', () => {
    const rows = buildTenantLedger({
      ...base,
      payments: [pay(1, 10000, '2026-10', '2026-12-05')],
      today: '2026-12-06',
    })
    expect(rows[0]).toMatchObject({
      month: '2026-10',
      balance: 0,
      status: 'paid',
      isLate: true,
      paidOn: '2026-12-05',
    })
  })

  it('sums multiple partial payments and takes the latest paid date', () => {
    const rows = buildTenantLedger({
      ...base,
      payments: [pay(1, 4000, '2026-10', '2026-10-05'), pay(2, 6000, '2026-10', '2026-11-03')],
      today: '2026-12-02',
    })
    expect(rows[0]).toMatchObject({
      paid: 10000,
      balance: 0,
      status: 'paid',
      isLate: true,
      paidOn: '2026-11-03',
    })
  })

  it('clamps an overpayment to one month and never spills into the next', () => {
    const rows = buildTenantLedger({
      ...base,
      payments: [pay(1, 12000, '2026-10', '2026-10-05')],
      today: '2026-12-02',
    })
    expect(rows[0]).toMatchObject({ paid: 12000, balance: 0 })
    expect(rows[1]).toMatchObject({ month: '2026-11', paid: 0, balance: 10000 })
  })

  it('stops billing at the month of move-out but keeps arrears', () => {
    const rows = buildTenantLedger({
      ...base,
      moveOutDate: '2026-11-20',
      payments: [],
      today: '2026-12-02',
    })
    expect(rows.map((row) => row.month)).toEqual(['2026-10', '2026-11'])
    expect(rows.every((row) => row.balance === 10000)).toBe(true)
  })

  it('ignores payments for months outside the tenancy', () => {
    const rows = buildTenantLedger({
      ...base,
      payments: [pay(1, 10000, '2026-09', '2026-09-30')],
      today: '2026-12-02',
    })
    expect(rows.reduce((sum, row) => sum + row.paid, 0)).toBe(0)
  })

  it('returns no rows when move-out precedes move-in', () => {
    expect(
      buildTenantLedger({
        ...base,
        moveOutDate: '2026-09-01',
        payments: [],
        today: '2026-12-02',
      }),
    ).toEqual([])
  })
})
