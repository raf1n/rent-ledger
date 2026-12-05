import { describe, expect, it } from 'vitest'
import {
  paymentsOutsideTenancy,
  validateProperty,
  validateRentChange,
  validateTenant,
  validateUnit,
  validateUnitLabel,
} from './entity-validation'

describe('validateProperty', () => {
  it('requires a name', () => {
    expect(validateProperty({ name: ' ', type: 'building', address: '' }).ok).toBe(false)
  })

  it('rejects an unknown type', () => {
    expect(validateProperty({ name: 'মূল ভবন', type: 'castle', address: '' }).ok).toBe(false)
  })

  it('accepts a building with an empty address', () => {
    expect(validateProperty({ name: 'মূল ভবন', type: 'building', address: '' })).toEqual({
      ok: true,
      value: { name: 'মূল ভবন', type: 'building', address: '' },
    })
  })
})

describe('validateUnit', () => {
  it('parses a Bangla rent', () => {
    expect(validateUnit({ label: '২য় তলা', monthlyRent: '১০,০০০' })).toEqual({
      ok: true,
      value: { label: '২য় তলা', monthlyRent: 10000 },
    })
  })

  it('rejects zero and missing rent', () => {
    expect(validateUnit({ label: '২য় তলা', monthlyRent: '০' }).ok).toBe(false)
    expect(validateUnit({ label: '২য় তলা', monthlyRent: '' }).ok).toBe(false)
  })

  it('requires a label', () => {
    expect(validateUnit({ label: '  ', monthlyRent: '5000' }).ok).toBe(false)
  })
})

describe('validateUnitLabel', () => {
  it('accepts a label', () => {
    expect(validateUnitLabel({ label: '২য় তলা' })).toEqual({
      ok: true,
      value: { label: '২য় তলা' },
    })
  })

  it('requires a label', () => {
    expect(validateUnitLabel({ label: '  ' }).ok).toBe(false)
  })
})

describe('validateRentChange', () => {
  it('parses a Bangla amount and a month', () => {
    expect(validateRentChange({ amount: '১০,০০০', effectiveFrom: '2026-12' }, '2026-01')).toEqual({
      ok: true,
      value: { amount: 10000, effectiveFrom: '2026-12' },
    })
  })

  it('rejects a zero amount', () => {
    expect(validateRentChange({ amount: '0', effectiveFrom: '2026-12' }, null).ok).toBe(false)
  })

  it('rejects an invalid month', () => {
    expect(validateRentChange({ amount: '9000', effectiveFrom: '2026-13' }, null).ok).toBe(false)
  })

  it('rejects a month before the tenancy started', () => {
    expect(validateRentChange({ amount: '9000', effectiveFrom: '2025-12' }, '2026-01').ok).toBe(
      false,
    )
  })
})

describe('paymentsOutsideTenancy', () => {
  const payments = [{ forMonth: '2026-09' }, { forMonth: '2026-10' }, { forMonth: '2026-12' }]

  it('finds payments before move-in and after move-out', () => {
    expect(paymentsOutsideTenancy(payments, '2026-10-01', '2026-11-20')).toEqual([
      '2026-09',
      '2026-12',
    ])
  })

  it('ignores the move-out bound for an active tenancy', () => {
    expect(paymentsOutsideTenancy(payments, '2026-10-01', null)).toEqual(['2026-09'])
  })

  it('returns nothing when every payment is inside the tenancy', () => {
    expect(paymentsOutsideTenancy([{ forMonth: '2026-10' }], '2026-10-01', '2026-10-31')).toEqual(
      [],
    )
  })
})

describe('validateTenant', () => {
  it('rejects a move-out before move-in', () => {
    expect(
      validateTenant({
        name: 'রহিমা',
        phone: '',
        moveInDate: '2026-10-01',
        moveOutDate: '2026-09-01',
      }).ok,
    ).toBe(false)
  })

  it('normalises an empty phone to null', () => {
    const result = validateTenant({
      name: 'রহিমা',
      phone: '  ',
      moveInDate: '2026-10-01',
      moveOutDate: '',
    })
    expect(result.ok && result.value.phone).toBeNull()
  })

  it('requires a valid move-in date', () => {
    expect(
      validateTenant({ name: 'রহিমা', phone: '', moveInDate: '', moveOutDate: '' }).ok,
    ).toBe(false)
  })
})
