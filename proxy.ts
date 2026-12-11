import { NextResponse, type NextRequest } from 'next/server'
import { auth } from '@/lib/auth/server'

const neonAuthMiddleware = auth.middleware({ loginUrl: '/login' })

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  if (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) {
    return neonAuthMiddleware(request)
  }

  return NextResponse.next({ request })
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
