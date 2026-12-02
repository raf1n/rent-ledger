import type { MonthStatus, TenantState } from '../rent-ledger'
import { MONTHS_BN, MONTHS_EN, translate, type Lang } from './messages'

const BANGLA_DIGITS = '০১২৩৪৫৬৭৮৯'

export function toBanglaDigits(value: string): string {
  return value.replace(/[0-9]/g, (digit) => BANGLA_DIGITS[Number(digit)] ?? digit)
}

function groupIndian(value: number): string {
  const text = String(value)
  if (text.length <= 3) return text
  const lastThree = text.slice(-3)
  const rest = text.slice(0, -3)
  return `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${lastThree}`
}

export function formatTaka(amount: number, lang: Lang): string {
  const grouped = groupIndian(amount)
  return lang === 'bn' ? `${toBanglaDigits(grouped)} টাকা` : `৳${grouped}`
}

function monthName(month: string, lang: Lang): string {
  const index = Number(month.slice(5, 7)) - 1
  const names = lang === 'bn' ? MONTHS_BN : MONTHS_EN
  return names[index] ?? ''
}

export function formatMonth(month: string, lang: Lang): string {
  const year = month.slice(0, 4)
  return `${monthName(month, lang)} ${lang === 'bn' ? toBanglaDigits(year) : year}`
}

export function formatDate(iso: string, lang: Lang): string {
  const year = iso.slice(0, 4)
  const day = Number(iso.slice(8, 10))
  const dayText = lang === 'bn' ? toBanglaDigits(String(day)) : String(day)
  const yearText = lang === 'bn' ? toBanglaDigits(year) : year
  return `${dayText} ${monthName(iso, lang)} ${yearText}`
}

export function formatCount(value: number, lang: Lang): string {
  return lang === 'bn' ? toBanglaDigits(String(value)) : String(value)
}

export function monthsBehindLabel(count: number, lang: Lang): string {
  if (lang === 'bn') return `${formatCount(count, lang)} ${translate(lang).monthsBehind}`
  return `${count} month${count === 1 ? '' : 's'} behind`
}

export function statusLabel(status: MonthStatus, lang: Lang): string {
  const dict = translate(lang)
  switch (status) {
    case 'paid':
      return dict.statusPaid
    case 'partial':
      return dict.statusPartial
    case 'late':
      return dict.statusLate
    case 'unpaid':
      return dict.statusUnpaid
  }
}

export function tenantStateLabel(state: TenantState, lang: Lang): string {
  const dict = translate(lang)
  switch (state) {
    case 'paid_up':
      return dict.statePaidUp
    case 'current_only':
      return dict.stateCurrentOnly
    case 'behind':
      return dict.stateBehind
  }
}

export function parseAmountInput(raw: string): number | null {
  const normalized = raw
    .replace(/[০-৯]/g, (digit) => String(BANGLA_DIGITS.indexOf(digit)))
    .replace(/[৳,\s\u00a0]/g, '')

  if (!/^\d+$/.test(normalized)) return null

  const value = Number(normalized)
  return Number.isSafeInteger(value) ? value : null
}
