import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const requestedNext = searchParams.get('next')

  // Only same-origin paths are allowed through: `next` comes from the URL.
  const next =
    requestedNext && requestedNext.startsWith('/') && !requestedNext.startsWith('//')
      ? requestedNext
      : null

  if (next) {
    return NextResponse.redirect(`${origin}${next}`)
  }

  const { data: session } = await auth.getSession()
  if (!session?.user) {
    return NextResponse.redirect(`${origin}/login`)
  }

  return NextResponse.redirect(`${origin}/dashboard`)
}
