import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { getSupabaseBrowserConfig, hasSupabaseBrowserConfig } from '@/lib/supabase/config'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  if (!hasSupabaseBrowserConfig()) {
    return supabaseResponse
  }

  const { url, anonKey } = getSupabaseBrowserConfig()

  const supabase = createServerClient(
    url,
    anonKey,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  const path = request.nextUrl.pathname

  // Auth API routes and callback handlers should never be intercepted
  if (path.startsWith('/api/auth') || path.startsWith('/auth/callback')) {
    return supabaseResponse
  }

  // Check for either a Supabase user or one of the exact Neon Auth session cookies.
  // This is a UX gate only: route handlers re-validate the session server-side.
  const neonSessionNames = [
    '__Secure-neon-auth.session_token',
    'neon-auth.session_token',
    '__Secure-better-auth.session_token',
    'better-auth.session_token',
  ];

  const isAuthenticated =
    !!user || neonSessionNames.some((name) => !!request.cookies.get(name)?.value);

  // Protect all dashboard routes
  if (path.startsWith('/dashboard') && !isAuthenticated) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // Redirect logged-in users away from auth pages
  if ((path === '/login' || path === '/signup') && isAuthenticated) {
    return NextResponse.redirect(new URL('/dashboard/normal', request.url))
  }

  return supabaseResponse
}
