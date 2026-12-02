export const DHAKA_TZ = 'Asia/Dhaka'

const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

function part(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  return parts.find((entry) => entry.type === type)?.value ?? ''
}

export function todayISO(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: DHAKA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)

  return `${part(parts, 'year')}-${part(parts, 'month')}-${part(parts, 'day')}`
}

export function monthOf(isoDate: string): string {
  return isoDate.slice(0, 7)
}

export function currentMonth(now: Date = new Date()): string {
  return monthOf(todayISO(now))
}

export function addMonths(month: string, delta: number): string {
  const match = MONTH_PATTERN.exec(month)
  const year = Number(match?.[1] ?? '0')
  const monthIndex = Number(match?.[2] ?? '1') - 1
  const total = year * 12 + monthIndex + delta
  const nextYear = Math.floor(total / 12)
  const nextMonth = total - nextYear * 12 + 1
  return `${String(nextYear).padStart(4, '0')}-${String(nextMonth).padStart(2, '0')}`
}

export function monthsBetween(startMonth: string, endMonth: string): string[] {
  if (compareMonths(startMonth, endMonth) > 0) return []
  const months: string[] = []
  let cursor = startMonth
  while (compareMonths(cursor, endMonth) <= 0) {
    months.push(cursor)
    cursor = addMonths(cursor, 1)
  }
  return months
}

export function compareMonths(a: string, b: string): number {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

export function isValidMonth(value: string): boolean {
  return MONTH_PATTERN.test(value)
}

export function isValidISODate(value: string): boolean {
  const match = DATE_PATTERN.exec(value)
  if (!match) return false

  const year = Number(match[1] ?? '0')
  const month = Number(match[2] ?? '0')
  const day = Number(match[3] ?? '0')
  if (year < 1000) return false

  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}
