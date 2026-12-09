'use client'

import { useTheme } from 'next-themes'
import { Toaster as Sonner } from 'sonner'

type ToasterProps = React.ComponentProps<typeof Sonner>

/**
 * Single app-wide toast surface. Actions used to report failures through
 * `alert()`, which blocks the page and cannot be styled or translated into
 * the dashboard's visual language.
 */
export function Toaster(props: ToasterProps) {
  const { resolvedTheme } = useTheme()

  return (
    <Sonner
      theme={(resolvedTheme as ToasterProps['theme']) ?? 'system'}
      position="bottom-right"
      closeButton
      richColors
      offset={16}
      gap={10}
      visibleToasts={4}
      toastOptions={{
        duration: 4000,
        className: 'font-sans text-sm',
        classNames: {
          toast: 'rounded-xl border-border shadow-lg',
          title: 'font-semibold',
          description: 'text-muted-foreground',
          actionButton: 'rounded-md bg-primary text-primary-foreground',
          cancelButton: 'rounded-md bg-muted text-muted-foreground',
          closeButton: 'rounded-md border-border bg-card',
        },
      }}
      {...props}
    />
  )
}
