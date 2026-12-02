'use server'

import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db } from '@/db/client'
import { requireSession } from '@/lib/session'
import { payments } from '@/db/schema'

export async function deletePayment(formData: FormData): Promise<void> {
  await requireSession()
  const paymentId = Number(formData.get('paymentId'))
  const tenantId = Number(formData.get('tenantId'))
  if (!Number.isSafeInteger(paymentId) || paymentId <= 0) return

  await db.delete(payments).where(eq(payments.id, paymentId))

  revalidatePath('/')
  revalidatePath('/tenants')
  revalidatePath('/reports')
  if (Number.isSafeInteger(tenantId) && tenantId > 0) revalidatePath(`/tenants/${tenantId}`)
}
