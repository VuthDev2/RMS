import type { Metadata, Viewport } from 'next'
import { Geist_Mono, Inter, Kantumruy_Pro } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { ThemeProvider } from '@/components/layout/theme-provider'
import { MotionProvider } from '@/components/layout/motion-provider'
import { ModalProvider } from '@/contexts/modal-context'
import { ConfirmProvider } from '@/contexts/confirm-context'
import { LanguageProvider } from '@/contexts/language-context'
import { Modal } from '@/components/modals/modal'
import { Toaster } from '@/components/ui/sonner'
import './globals.css'

// Self-hosted at build time, so there is no runtime request to Google. Inter
// covers Latin glyphs; Khmer codepoints fall through to Kantumruy Pro, whose
// tall ascenders and stacked subscripts are drawn for the script rather than
// borrowed from a Latin face.
const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

const kantumruy = Kantumruy_Pro({
  subsets: ['khmer', 'latin'],
  variable: '--font-kantumruy',
  display: 'swap',
})

// Figures, room numbers and payment codes use `font-mono`; without a loaded
// mono face they fall back to the OS default, which changes width per platform.
const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'BONTOB - Cambodia Rental Management System',
  description: 'The operating system for modern Cambodian student housing and rental properties.',
  generator: 'bontob',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="km"
      className={`relative ${inter.variable} ${kantumruy.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <body className="antialiased min-h-screen bg-background text-foreground font-sans">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <MotionProvider>
            <LanguageProvider>
              <ModalProvider>
                <ConfirmProvider>
                  {children}
                  <Modal />
                </ConfirmProvider>
                <Toaster />
              </ModalProvider>
            </LanguageProvider>
          </MotionProvider>
          <Analytics />
        </ThemeProvider>
      </body>
    </html>
  )
}
