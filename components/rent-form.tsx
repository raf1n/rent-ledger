'use client'

import { useActionState } from 'react'
import { changeRent, type EntityFormState } from '@/app/manage/actions'
import { FieldError } from '@/components/field-error'
import { inputClass, labelClass, submitClass } from '@/components/form-styles'
import { translate, type Lang } from '@/lib/i18n'
import { errorMessage } from '@/lib/i18n/errors'

const initialState: EntityFormState = { errors: {} }

export function RentForm({
  lang,
  unitId,
  currentRent,
  currentMonth,
}: {
  lang: Lang
  unitId: number
  currentRent: number
  currentMonth: string
}) {
  const dict = translate(lang)
  const [state, formAction, pending] = useActionState(changeRent, initialState)

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="unitId" value={unitId} />

      <div className="flex flex-col gap-2">
        <label htmlFor="rent-amount" className={labelClass}>
          {dict.amount}
        </label>
        <input
          id="rent-amount"
          name="amount"
          inputMode="decimal"
          defaultValue={String(currentRent)}
          className={inputClass}
        />
        <FieldError message={errorMessage(state.errors.amount, dict)} />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="rent-month" className={labelClass}>
          {dict.effectiveFrom}
        </label>
        <input
          id="rent-month"
          name="effectiveMonth"
          type="month"
          defaultValue={currentMonth}
          className={inputClass}
        />
        <p className="text-sm text-gray-500">{dict.rentHint}</p>
        <FieldError message={errorMessage(state.errors.effectiveFrom, dict)} />
      </div>

      <button type="submit" disabled={pending} className={submitClass}>
        {dict.saveChanges}
      </button>
    </form>
  )
}
