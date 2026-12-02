'use client'

import { useActionState } from 'react'
import { createProperty, updateProperty, type EntityFormState } from '@/app/manage/actions'
import { FieldError } from '@/components/field-error'
import { inputClass, labelClass, submitClass } from '@/components/form-styles'
import { translate, type Lang } from '@/lib/i18n'
import { errorMessage } from '@/lib/i18n/errors'

interface PropertyDefaults {
  id: number
  name: string
  type: 'building' | 'tin_shed'
  address: string
}

const initialState: EntityFormState = { errors: {} }

export function PropertyForm({ lang, property }: { lang: Lang; property?: PropertyDefaults }) {
  const dict = translate(lang)
  const [state, formAction, pending] = useActionState(
    property ? updateProperty : createProperty,
    initialState,
  )

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {property ? <input type="hidden" name="id" value={property.id} /> : null}

      <div className="flex flex-col gap-2">
        <label htmlFor="property-name" className={labelClass}>
          {dict.name}
        </label>
        <input
          id="property-name"
          name="name"
          defaultValue={property?.name}
          className={inputClass}
        />
        <FieldError message={errorMessage(state.errors.name, dict)} />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="property-type" className={labelClass}>
          {dict.propertyType}
        </label>
        <select
          id="property-type"
          name="type"
          defaultValue={property?.type ?? 'building'}
          className={inputClass}
        >
          <option value="building">{dict.building}</option>
          <option value="tin_shed">{dict.tinShed}</option>
        </select>
        <FieldError message={errorMessage(state.errors.type, dict)} />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="property-address" className={labelClass}>
          {dict.address}
        </label>
        <input
          id="property-address"
          name="address"
          defaultValue={property?.address}
          className={inputClass}
        />
      </div>

      <button type="submit" disabled={pending} className={submitClass}>
        {property ? dict.saveChanges : dict.add}
      </button>
    </form>
  )
}
