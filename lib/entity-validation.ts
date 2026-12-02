import { compareMonths, isValidISODate, monthOf } from './dates'
import { parseAmountInput } from './i18n/format'

export type EntityErrors = Record<string, string>

export interface PropertyInput {
  name: string
  type: 'building' | 'tin_shed'
  address: string
}

export interface UnitInput {
  label: string
  monthlyRent: number
}

export interface TenantInput {
  name: string
  phone: string | null
  moveInDate: string
  moveOutDate: string | null
}

export function validateProperty(raw: {
  name: string
  type: string
  address: string
}): { ok: true; value: PropertyInput } | { ok: false; errors: EntityErrors } {
  const errors: EntityErrors = {}

  const name = raw.name.trim()
  if (name === '') errors.name = 'name_required'

  if (raw.type !== 'building' && raw.type !== 'tin_shed') errors.type = 'type_invalid'

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    value: { name, type: raw.type as PropertyInput['type'], address: raw.address.trim() },
  }
}

export function validateUnit(raw: {
  label: string
  monthlyRent: string
}): { ok: true; value: UnitInput } | { ok: false; errors: EntityErrors } {
  const errors: EntityErrors = {}

  const label = raw.label.trim()
  if (label === '') errors.label = 'label_required'

  const rent = parseAmountInput(raw.monthlyRent)
  if (rent === null || rent <= 0) errors.monthlyRent = 'rent_invalid'

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return { ok: true, value: { label, monthlyRent: rent ?? 0 } }
}

export function paymentsOutsideTenancy(
  payments: { forMonth: string }[],
  moveInDate: string,
  moveOutDate: string | null,
): string[] {
  const startMonth = monthOf(moveInDate)
  const endMonth = moveOutDate === null ? null : monthOf(moveOutDate)

  return payments
    .map((payment) => payment.forMonth)
    .filter(
      (month) =>
        compareMonths(month, startMonth) < 0 ||
        (endMonth !== null && compareMonths(month, endMonth) > 0),
    )
}

export function validateTenant(raw: {
  name: string
  phone: string
  moveInDate: string
  moveOutDate: string
}): { ok: true; value: TenantInput } | { ok: false; errors: EntityErrors } {
  const errors: EntityErrors = {}

  const name = raw.name.trim()
  if (name === '') errors.name = 'name_required'

  if (!isValidISODate(raw.moveInDate)) errors.moveInDate = 'date_invalid'

  const moveOutDate = raw.moveOutDate.trim()
  if (moveOutDate !== '') {
    if (!isValidISODate(moveOutDate)) errors.moveOutDate = 'date_invalid'
    else if (isValidISODate(raw.moveInDate) && moveOutDate < raw.moveInDate) {
      errors.moveOutDate = 'moveout_before_movein'
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  const phone = raw.phone.trim()

  return {
    ok: true,
    value: {
      name,
      phone: phone === '' ? null : phone,
      moveInDate: raw.moveInDate,
      moveOutDate: moveOutDate === '' ? null : moveOutDate,
    },
  }
}
