'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Loader2, Mail, Lock } from 'lucide-react';
import { AuthLayout, AuthLink } from '@/components/auth/auth-layout';
import { AuthField } from '@/components/auth/auth-field';
import { AuthAlert } from '@/components/auth/auth-alert';
import { GoogleButton } from '@/components/auth/google-button';
import { Divider } from '@/components/auth/divider';
import { authClient } from '@/lib/auth/client';

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginPageFallback />}>
      <LoginPageContent />
    </Suspense>
  );
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      const { data, error: authError } = await authClient.signIn.email({
        email,
        password,
      });

      if (authError) {
        setError(authError.message || 'Invalid email or password');
        return;
      }

      window.location.href = '/dashboard/normal/meters';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your landlord account to continue."
      footer={
        <>
          New to Dormify? <AuthLink href="/signup">Create landlord account</AuthLink>
        </>
      }
    >
      <div className="space-y-4">
        {error ? <AuthAlert variant="error">{error}</AuthAlert> : null}

        {searchParams.get('registered') === 'verify' ? (
          <AuthAlert variant="success">
            Account created! Please check your email inbox to verify your account, then sign in.
          </AuthAlert>
        ) : null}

        {searchParams.get('registered') === 'true' ? (
          <AuthAlert variant="success">
            Account created successfully! You can now sign in below.
          </AuthAlert>
        ) : null}

        {searchParams.get('logged_out') === 'true' ? (
          <AuthAlert variant="success">
            You have been signed out safely.
          </AuthAlert>
        ) : null}

        {searchParams.get('reset') === 'success' ? (
          <AuthAlert variant="success">Password updated. Sign in with your new password.</AuthAlert>
        ) : null}

        {searchParams.get('error') === 'auth_callback_failed' ? (
          <AuthAlert variant="error">
            We couldn&apos;t complete that sign-in. Please try again.
          </AuthAlert>
        ) : null}

        <form onSubmit={handleLogin} className="space-y-3.5">
          <AuthField
            label="Email"
            icon={Mail}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <AuthField
            label="Password"
            icon={Lock}
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            action={
              <Link
                href="/forgot"
                className="text-xs font-medium text-muted-foreground transition-colors hover:text-primary outline-none focus-visible:ring-1 focus-visible:ring-ring rounded-xs"
              >
                Forgot password?
              </Link>
            }
          />

          <Button
            type="submit"
            disabled={isLoading}
            className="auth-primary h-12 w-full rounded-xl bg-primary text-primary-foreground text-sm sm:text-base font-semibold shadow-xs hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="size-4 animate-spin mr-2" />
                Signing in…
              </>
            ) : (
              'Sign in'
            )}
          </Button>
        </form>

        <Divider />

        <GoogleButton onError={setError} />
      </div>
    </AuthLayout>
  );
}

function LoginPageFallback() {
  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your account to continue."
    >
      <div className="space-y-4" aria-busy="true" aria-label="Loading sign in form">
        <div className="h-[60px] animate-pulse rounded-xl bg-muted/60" />
        <div className="h-[60px] animate-pulse rounded-xl bg-muted/60" />
        <div className="h-11 animate-pulse rounded-xl bg-muted/60" />
      </div>
    </AuthLayout>
  );
}
