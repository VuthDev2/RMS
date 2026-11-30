import type { Metadata, Viewport } from 'next'
import { Analytics } from '@vercel/analytics/next'
import { ThemeProvider } from '@/components/layout/theme-provider'
import { ModalProvider } from '@/contexts/modal-context'
import { LanguageProvider } from '@/contexts/language-context'
import { Modal } from '@/components/modals/modal'
import './globals.css'

export const metadata: Metadata = {
  title: 'Dormify - Cambodia Rental Management System',
  description: 'The operating system for modern Cambodian student housing and rental properties.',
  generator: 'dormify',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="km" suppressHydrationWarning>
      <body className="antialiased min-h-screen bg-background text-foreground font-sans">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <LanguageProvider>
            <ModalProvider>
              {children}
              <Modal />
            </ModalProvider>
          </LanguageProvider>
          <Analytics />
        </ThemeProvider>
      </body>
    </html>
  )
}
