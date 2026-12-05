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
