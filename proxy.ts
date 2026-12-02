import { NextResponse, type NextRequest } from 'next/server'
import { AUTH_COOKIE, verifySession } from '@/lib/auth'

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const authenticated = await verifySession(
    request.cookies.get(AUTH_COOKIE)?.value,
    process.env.APP_PIN ?? '',
  )

  if (pathname === '/login') {
    if (authenticated) return NextResponse.redirect(new URL('/', request.url))
    return NextResponse.next()
  }

  if (!authenticated) return NextResponse.redirect(new URL('/login', request.url))

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
