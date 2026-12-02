'use client'

import { useActionState } from 'react'
import { createTenant, updateTenant, type EntityFormState } from '@/app/manage/actions'
import { FieldError } from '@/components/field-error'
import { inputClass, labelClass, submitClass } from '@/components/form-styles'
import { translate, type Lang } from '@/lib/i18n'
import { errorMessage } from '@/lib/i18n/errors'

interface TenantDefaults {
  id: number
  name: string
  phone: string | null
  moveInDate: string
  moveOutDate: string | null
}

const initialState: EntityFormState = { errors: {} }

export function TenantForm({
  lang,
  unitId,
  today,
  tenant,
}: {
  lang: Lang
  unitId: number
  today: string
  tenant?: TenantDefaults
}) {
  const dict = translate(lang)
  const [state, formAction, pending] = useActionState(
    tenant ? updateTenant : createTenant,
    initialState,
  )

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {tenant ? (
        <input type="hidden" name="id" value={tenant.id} />
      ) : (
        <input type="hidden" name="unitId" value={unitId} />
      )}

      <div className="flex flex-col gap-2">
        <label htmlFor="tenant-name" className={labelClass}>
          {dict.name}
        </label>
        <input
          id="tenant-name"
          name="name"
          defaultValue={tenant?.name}
          className={inputClass}
        />
        <FieldError message={errorMessage(state.errors.name, dict)} />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="tenant-phone" className={labelClass}>
          {dict.phone}
        </label>
        <input
          id="tenant-phone"
          name="phone"
          inputMode="tel"
          defaultValue={tenant?.phone ?? ''}
          className={inputClass}
        />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="tenant-move-in" className={labelClass}>
          {dict.moveInDate}
        </label>
        <input
          id="tenant-move-in"
          name="moveInDate"
          type="date"
          defaultValue={tenant?.moveInDate ?? today}
          className={inputClass}
        />
        <FieldError message={errorMessage(state.errors.moveInDate, dict)} />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="tenant-move-out" className={labelClass}>
          {dict.moveOutDate}
        </label>
        <input
          id="tenant-move-out"
          name="moveOutDate"
          type="date"
          defaultValue={tenant?.moveOutDate ?? ''}
          className={inputClass}
        />
        <p className="text-sm text-gray-500">{dict.leaveBlankForNone}</p>
        <FieldError message={errorMessage(state.errors.moveOutDate, dict)} />
      </div>

      <FieldError message={errorMessage(state.errors._form, dict)} />

      <button type="submit" disabled={pending} className={submitClass}>
        {tenant ? dict.saveChanges : dict.add}
      </button>
    </form>
  )
}
