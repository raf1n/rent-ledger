import { describe, expect, it } from 'vitest'
import {
  addMonths,
  compareMonths,
  currentMonth,
  isValidISODate,
  isValidMonth,
  monthOf,
  monthsBetween,
  todayISO,
} from './dates'

describe('todayISO', () => {
  it('rolls to the next Dhaka day while UTC is still on the previous one', () => {
    expect(todayISO(new Date('2026-11-30T20:00:00Z'))).toBe('2026-12-01')
  })

  it('uses the Dhaka date late in the UTC day', () => {
    expect(todayISO(new Date('2026-12-01T18:00:00Z'))).toBe('2026-12-02')
  })
})

describe('month math', () => {
  it('extracts the month', () => {
    expect(monthOf('2026-12-02')).toBe('2026-12')
  })

  it('derives the current month from the Dhaka clock', () => {
    expect(currentMonth(new Date('2026-11-30T20:00:00Z'))).toBe('2026-12')
  })

  it('crosses year boundaries without Date parsing', () => {
    expect(addMonths('2025-12', 1)).toBe('2026-01')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addMonths('2026-01', -13)).toBe('2024-12')
  })

  it('lists months inclusively across a year boundary', () => {
    expect(monthsBetween('2025-10', '2026-02')).toEqual([
      '2025-10',
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ])
  })

  it('lists a single month when start equals end', () => {
    expect(monthsBetween('2026-02', '2026-02')).toEqual(['2026-02'])
  })

  it('returns nothing when the end precedes the start', () => {
    expect(monthsBetween('2026-03', '2026-02')).toEqual([])
  })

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
