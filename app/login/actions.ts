'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { AUTH_COOKIE, signSession } from '@/lib/auth'
import { isWeakPin } from '@/lib/pin-policy'

export interface LoginState {
  error: string | null
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let difference = 0
  for (let index = 0; index < a.length; index += 1) {
    difference |= a.charCodeAt(index) ^ b.charCodeAt(index)
  }
  return difference === 0
}

export async function login(_previous: LoginState, formData: FormData): Promise<LoginState> {
  await new Promise((resolve) => setTimeout(resolve, 400))

  const pin = String(formData.get('pin') ?? '')
  const expected = process.env.APP_PIN ?? ''
  if (isWeakPin(expected)) {
    console.warn('[bhara-khata] APP_PIN is shorter than 8 characters and can be brute-forced')
  }
  if (!expected || !safeEqual(pin, expected)) return { error: 'wrong_pin' }

  const expiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000
  const token = await signSession(expiresAt, expected)
  const store = await cookies()

  store.set(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: new Date(expiresAt),
  })

  redirect('/')
}

export async function logout(): Promise<void> {
  const store = await cookies()
  store.delete(AUTH_COOKIE)
  redirect('/login')
}
