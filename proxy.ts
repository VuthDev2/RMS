import { type NextRequest } from 'next/server'
import { auth } from '@/lib/auth/server'
import { updateSession } from '@/lib/supabase/middleware'

const neonAuthMiddleware = auth.middleware({ loginUrl: '/login' })

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  if (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) {
    // Neon must exchange the OAuth verifier before the legacy guard checks the session.
    return neonAuthMiddleware(request)
  }

  return await updateSession(request)
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
