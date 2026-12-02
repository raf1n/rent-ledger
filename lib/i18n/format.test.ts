import { describe, expect, it } from 'vitest'
import {
  formatCount,
  formatDate,
  formatMonth,
  formatTaka,
  monthsBehindLabel,
  parseAmountInput,
  toBanglaDigits,
} from './format'
import { bn, en } from './messages'

describe('dictionaries', () => {
  it('has the same keys in both languages and no blank strings', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(bn).sort())
    for (const value of [...Object.values(bn), ...Object.values(en)]) {
      expect(String(value).trim()).not.toBe('')
    }
  })
})

describe('toBanglaDigits', () => {
  it('maps every digit', () => {
    expect(toBanglaDigits('0123456789')).toBe('০১২৩৪৫৬৭৮৯')
  })
})

describe('formatTaka', () => {
  it('uses Bangla numerals and taka in Bangla', () => {
    expect(formatTaka(12000, 'bn')).toBe('১২,০০০ টাকা')
  })

  it('groups large amounts in lakhs', () => {
    expect(formatTaka(120000, 'bn')).toBe('১,২০,০০০ টাকা')
  })

  it('uses a taka sign in English', () => {
    expect(formatTaka(12000, 'en')).toBe('৳12,000')
  })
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

describe('formatCount', () => {
  it('uses Bangla numerals for counts', () => {
    expect(formatCount(3, 'bn')).toBe('৩')
    expect(formatCount(12, 'bn')).toBe('১২')
  })

  it('keeps English numerals in English', () => {
    expect(formatCount(3, 'en')).toBe('3')
  })
})

describe('monthsBehindLabel', () => {
  it('pluralises English', () => {
    expect(monthsBehindLabel(1, 'en')).toBe('1 month behind')
    expect(monthsBehindLabel(3, 'en')).toBe('3 months behind')
  })

  it('uses Bangla numerals and no plural marker in Bangla', () => {
    expect(monthsBehindLabel(1, 'bn')).toBe('১ মাস পিছিয়ে')
    expect(monthsBehindLabel(3, 'bn')).toBe('৩ মাস পিছিয়ে')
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
    for (const raw of ['', 'abc', '-5', '১০.ab']) {
      expect(parseAmountInput(raw)).toBeNull()
    }
  })
})
