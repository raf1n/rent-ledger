const encoder = new TextEncoder()

export const AUTH_COOKIE = 'bk_auth'

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(value: string): Uint8Array | null {
  try {
    const padded = value.replace(/-/g, '+').replace(/_/g, '/')
    const withPadding = padded + '='.repeat((4 - (padded.length % 4)) % 4)
    const binary = atob(withPadding)
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index)
    }
    return bytes
  } catch {
    return null
  }
}

async function hmac(secret: string, payload: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(payload)))
}

export async function signSession(expiresAt: number, secret: string): Promise<string> {
  if (secret.length === 0) return ''
  const signature = await hmac(secret, String(expiresAt))
  return `${expiresAt}.${toBase64Url(signature)}`
}

export async function verifySession(
  token: string | undefined,
  secret: string,
  now: number = Date.now(),
): Promise<boolean> {
  if (!token || secret.length === 0) return false

  const parts = token.split('.')
  if (parts.length !== 2) return false

  const [expiresRaw, signatureRaw] = parts
  if (!expiresRaw || !signatureRaw) return false

  const expiresAt = Number(expiresRaw)
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= now) return false

  const expected = await hmac(secret, expiresRaw)
  const provided = fromBase64Url(signatureRaw)
  if (!provided || provided.length !== expected.length) return false

  let difference = 0
  for (let index = 0; index < expected.length; index += 1) {
    difference |= (expected[index] ?? 0) ^ (provided[index] ?? 0)
  }
  return difference === 0
}
