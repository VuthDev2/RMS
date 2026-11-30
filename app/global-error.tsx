'use client';

/**
 * Catches errors thrown in the root layout itself. Because this replaces the
 * root layout, it must render its own <html> and <body> — and it cannot rely on
 * the app's providers, so the styling below is intentionally self-contained.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          background: '#ffffff',
          color: '#111827',
          fontFamily:
            'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
        }}
      >
        <div style={{ maxWidth: '26rem', textAlign: 'center' }}>
          <p
            style={{
              margin: 0,
              fontSize: '11px',
              letterSpacing: '0.3em',
              textTransform: 'uppercase',
              color: '#6b7280',
            }}
          >
            Application error
          </p>
          <h1 style={{ margin: '16px 0 0', fontSize: '1.5rem', lineHeight: 1.2 }}>
            The app failed to start.
          </h1>
          <p style={{ margin: '12px 0 0', fontSize: '0.9rem', lineHeight: 1.6, color: '#4b5563' }}>
            Something went wrong before the page could render. Reloading usually fixes it.
          </p>
          {error.digest ? (
            <p style={{ margin: '16px 0 0', fontSize: '11px', color: '#9ca3af' }}>
              Reference: {error.digest}
            </p>
          ) : null}
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: '28px',
              padding: '12px 24px',
              borderRadius: '999px',
              border: 'none',
              background: '#111827',
              color: '#ffffff',
              fontSize: '0.875rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Reload the app
          </button>
        </div>
      </body>
    </html>
  );
}
