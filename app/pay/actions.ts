'use server'

import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireSession } from '@/lib/session'
import { db } from '@/db/client'
import { payments, tenants } from '@/db/schema'
import { currentMonth } from '@/lib/dates'
import { validatePayment, type FieldErrors } from '@/lib/validation'

export interface PaymentFormState {
  errors: FieldErrors
}

export async function recordPayment(
  _previous: PaymentFormState,
  formData: FormData,
): Promise<PaymentFormState> {
  await requireSession()
  const raw = {
    tenantId: String(formData.get('tenantId') ?? ''),
    amount: String(formData.get('amount') ?? ''),
    forMonth: String(formData.get('forMonth') ?? ''),
    paidOn: String(formData.get('paidOn') ?? ''),
    note: String(formData.get('note') ?? ''),
  }

  const tenantId = Number(raw.tenantId)
  if (!Number.isSafeInteger(tenantId) || tenantId <= 0) {
    return { errors: { tenantId: 'tenant_required' } }
  }

  const tenant = await db.query.tenants.findFirst({
    where: eq(tenants.id, tenantId),
    columns: { moveInDate: true, moveOutDate: true },
  })
  if (!tenant) return { errors: { tenantId: 'tenant_required' } }

  const result = validatePayment(raw, {
    todayMonth: currentMonth(),
    moveInDate: tenant.moveInDate,
    moveOutDate: tenant.moveOutDate,
  })
  if (!result.ok) return { errors: result.errors }

  await db.insert(payments).values({
    tenantId: result.value.tenantId,
    amount: result.value.amount,
    forMonth: result.value.forMonth,
    paidOn: result.value.paidOn,
    note: result.value.note,
  })

  revalidatePath('/')
  revalidatePath('/tenants')
  revalidatePath('/reports')
  revalidatePath(`/tenants/${result.value.tenantId}`)

  redirect('/')
}
