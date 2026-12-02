'use client'

import { useActionState } from 'react'
import { createUnit, updateUnit, type EntityFormState } from '@/app/manage/actions'
import { FieldError } from '@/components/field-error'
import { inputClass, labelClass, submitClass } from '@/components/form-styles'
import { translate, type Lang } from '@/lib/i18n'
import { errorMessage } from '@/lib/i18n/errors'

interface UnitDefaults {
  id: number
  label: string
  monthlyRent: number
}

const initialState: EntityFormState = { errors: {} }

export function UnitForm({
  lang,
  propertyId,
  unit,
}: {
  lang: Lang
  propertyId: number
  unit?: UnitDefaults
}) {
  const dict = translate(lang)
  const [state, formAction, pending] = useActionState(
    unit ? updateUnit : createUnit,
    initialState,
  )

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {unit ? (
        <input type="hidden" name="id" value={unit.id} />
      ) : (
        <input type="hidden" name="propertyId" value={propertyId} />
      )}

      <div className="flex flex-col gap-2">
        <label htmlFor="unit-label" className={labelClass}>
          {dict.unit}
        </label>
        <input id="unit-label" name="label" defaultValue={unit?.label} className={inputClass} />
        <FieldError message={errorMessage(state.errors.label, dict)} />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="unit-rent" className={labelClass}>
          {dict.monthlyRent}
        </label>
        <input
          id="unit-rent"
          name="monthlyRent"
          inputMode="decimal"
          defaultValue={unit ? String(unit.monthlyRent) : ''}
          className={inputClass}
        />
        <FieldError message={errorMessage(state.errors.monthlyRent, dict)} />
      </div>

      <button type="submit" disabled={pending} className={submitClass}>
        {unit ? dict.saveChanges : dict.add}
      </button>
    </form>
  )
}
