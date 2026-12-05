import type { Dict } from './messages'

export function errorMessage(code: string | undefined, dict: Dict): string | null {
  if (!code) return null
  switch (code) {
    case 'tenant_required':
    case 'name_required':
    case 'label_required':
    case 'type_invalid':
      return dict.errorRequired
    case 'amount_required':
    case 'amount_invalid':
    case 'rent_invalid':
      return dict.errorAmountInvalid
    case 'month_invalid':
      return dict.errorMonthInvalid
    case 'month_outside_tenancy':
      return dict.errorMonthOutsideTenancy
    case 'month_after_current':
      return dict.errorMonthAfterCurrent
    case 'date_invalid':
      return dict.errorDateInvalid
    case 'date_after_month':
      return dict.errorDateAfterMonth
    case 'moveout_before_movein':
      return dict.errorMoveOutBeforeMoveIn
    case 'payments_outside_tenancy':
      return dict.errorPaymentsOutsideTenancy
    case 'unit_occupied':
      return dict.errorUnitOccupied
    case 'rent_locked_month':
      return dict.errorRentLockedMonth
    case 'rent_effective_invalid':
      return dict.errorRentEffectiveInvalid
    case 'last_charge':
      return dict.errorLastRentCharge
    case 'note_too_long':
      return dict.errorNoteTooLong
    case 'has_children':
      return dict.deleteBlocked
    default:
      return dict.errorUnknown
  }
}
