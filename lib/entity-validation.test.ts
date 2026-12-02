import { describe, expect, it } from 'vitest'
import { validateProperty, validateTenant, validateUnit } from './entity-validation'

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
