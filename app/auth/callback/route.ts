import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const requestedNext = searchParams.get('next')

  // Only same-origin paths are allowed through: `next` comes from the URL.
  const next =
    requestedNext && requestedNext.startsWith('/') && !requestedNext.startsWith('//')
      ? requestedNext
      : null

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`)
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)

  if (error) {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`)
  }

  // Recovery links carry their own destination (e.g. /reset) and must not be
  // sent to a dashboard.
  if (next) {
    return NextResponse.redirect(`${origin}${next}`)
  }

  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.redirect(`${origin}/login`)
  }

  // There is only one dashboard now (the paid tiers and the demo tenant/chef
  // dashboards were removed), so every sign-in lands on the same page.
  return NextResponse.redirect(`${origin}/dashboard/normal`)
}
