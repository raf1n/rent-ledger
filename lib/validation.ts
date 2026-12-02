import { compareMonths, isValidISODate, isValidMonth, monthOf } from './dates'
import { parseAmountInput } from './i18n/format'

export interface PaymentInput {
  tenantId: number
  amount: number
  forMonth: string
  paidOn: string
  note: string | null
}

export type PaymentField = 'tenantId' | 'amount' | 'forMonth' | 'paidOn' | 'note'
export type FieldErrors = Partial<Record<PaymentField, string>>

export interface PaymentContext {
  todayMonth: string
  moveInDate: string
  moveOutDate: string | null
}

export interface RawPayment {
  tenantId: string
  amount: string
  forMonth: string
  paidOn: string
  note: string
}

export type PaymentResult =
  | { ok: true; value: PaymentInput }
  | { ok: false; errors: FieldErrors }

export function validatePayment(raw: RawPayment, context: PaymentContext): PaymentResult {
  const errors: FieldErrors = {}

  const tenantId = Number(raw.tenantId)
  if (!Number.isSafeInteger(tenantId) || tenantId <= 0) errors.tenantId = 'tenant_required'

  const amount = parseAmountInput(raw.amount)
  if (amount === null) errors.amount = raw.amount.trim() === '' ? 'amount_required' : 'amount_invalid'
  else if (amount <= 0) errors.amount = 'amount_invalid'

  if (!isValidMonth(raw.forMonth)) {
    errors.forMonth = 'month_invalid'
  } else if (compareMonths(raw.forMonth, monthOf(context.moveInDate)) < 0) {
    errors.forMonth = 'month_outside_tenancy'
  } else if (context.moveOutDate && compareMonths(raw.forMonth, monthOf(context.moveOutDate)) > 0) {
    errors.forMonth = 'month_outside_tenancy'
  } else if (compareMonths(raw.forMonth, context.todayMonth) > 0) {
    errors.forMonth = 'month_after_current'
  }

  if (!isValidISODate(raw.paidOn)) {
    errors.paidOn = 'date_invalid'
  } else if (isValidMonth(raw.forMonth) && raw.paidOn < `${raw.forMonth}-01`) {
    errors.paidOn = 'date_after_month'
  }

  const note = raw.note.trim()
  if (note.length > 200) errors.note = 'note_too_long'

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    value: {
      tenantId,
      amount: amount ?? 0,
      forMonth: raw.forMonth,
      paidOn: raw.paidOn,
      note: note === '' ? null : note,
    },
  }
}
