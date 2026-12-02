import { describe, expect, it } from 'vitest'
import { validatePayment } from './validation'

const ctx = { todayMonth: '2026-12', moveInDate: '2026-10-01', moveOutDate: null }

const good = {
  tenantId: '1',
  amount: '১০,০০০',
  forMonth: '2026-10',
  paidOn: '2026-12-05',
  note: '',
}

describe('validatePayment', () => {
  it('parses Bangla numerals and a comma separator', () => {
    const result = validatePayment(good, ctx)
    expect(result.ok && result.value.amount).toBe(10000)
  })

  it('normalises an empty note to null and keeps text otherwise', () => {
    const result = validatePayment({ ...good, note: ' নগদ ' }, ctx)
    expect(result.ok && result.value.note).toBe('নগদ')
    const blank = validatePayment({ ...good, note: '   ' }, ctx)
    expect(blank.ok && blank.value.note).toBeNull()
  })

  it('rejects zero, negative and garbage amounts', () => {
    for (const amount of ['0', '-500', 'abc', '']) {
      const result = validatePayment({ ...good, amount }, ctx)
      expect(result.ok).toBe(false)
      if (!result.ok) expect(result.errors.amount).toMatch(/amount_/)
    }
  })

  it('requires a tenant', () => {
    const result = validatePayment({ ...good, tenantId: '' }, ctx)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.tenantId).toBe('tenant_required')
  })

  it('rejects a month before move-in and a month after the current month', () => {
    expect(validatePayment({ ...good, forMonth: '2026-09' }, ctx).ok).toBe(false)
    expect(validatePayment({ ...good, forMonth: '2027-01' }, ctx).ok).toBe(false)
  })

  it('rejects a month after move-out', () => {
    const result = validatePayment(
      { ...good, forMonth: '2026-12' },
      { ...ctx, moveOutDate: '2026-11-15' },
    )
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.forMonth).toBe('month_outside_tenancy')
  })

  it('rejects a paid_on before the paid month began', () => {
    const result = validatePayment({ ...good, paidOn: '2026-09-30' }, ctx)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.paidOn).toBe('date_after_month')
  })

  it('accepts a paid_on after the month it pays for', () => {
    expect(validatePayment(good, ctx).ok).toBe(true)
  })

  it('rejects an impossible date', () => {
    const result = validatePayment({ ...good, paidOn: '2026-02-30' }, ctx)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.paidOn).toBe('date_invalid')
  })

  it('rejects a note longer than 200 characters', () => {
    const result = validatePayment({ ...good, note: 'ক'.repeat(201) }, ctx)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.note).toBe('note_too_long')
  })
})
