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
import { useLanguage } from '@/contexts/language-context';
import { authCopy } from '@/lib/i18n/auth';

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
  const { language } = useLanguage();
  const copy = authCopy[language];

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
        setError(authError.message || copy.login.invalid);
        return;
      }

      window.location.href = '/dashboard/meters';
    } catch (err) {
      setError(err instanceof Error ? err.message : copy.login.unable);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      title={copy.login.title}
      subtitle={copy.login.subtitle}
      footer={
        <>
          {copy.login.new_prompt} <AuthLink href="/signup">{copy.login.new_link}</AuthLink>
        </>
      }
    >
      <div className="space-y-4">
        {error ? <AuthAlert variant="error">{error}</AuthAlert> : null}

        {searchParams.get('registered') === 'verify' ? (
          <AuthAlert variant="success">{copy.login.registered_verify}</AuthAlert>
        ) : null}

        {searchParams.get('registered') === 'true' ? (
          <AuthAlert variant="success">{copy.login.registered_ok}</AuthAlert>
        ) : null}

        {searchParams.get('logged_out') === 'true' ? (
          <AuthAlert variant="success">{copy.login.logged_out}</AuthAlert>
        ) : null}

        {searchParams.get('reset') === 'success' ? (
          <AuthAlert variant="success">{copy.login.reset_success}</AuthAlert>
        ) : null}

        {searchParams.get('error') === 'auth_callback_failed' ? (
          <AuthAlert variant="error">{copy.login.callback_failed}</AuthAlert>
        ) : null}

        <form onSubmit={handleLogin} className="space-y-3.5">
          <AuthField
            label={copy.common.email}
            icon={Mail}
            type="email"
            autoComplete="email"
            placeholder={copy.common.email_placeholder}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <AuthField
            label={copy.common.password}
            icon={Lock}
            type="password"
            autoComplete="current-password"
            placeholder={copy.common.password_placeholder}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            action={
              <Link
                href="/forgot"
                className="text-xs font-medium text-muted-foreground transition-colors hover:text-primary outline-none focus-visible:ring-1 focus-visible:ring-ring rounded-xs"
              >
                {copy.login.forgot}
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
                {copy.login.submitting}
              </>
            ) : (
              copy.login.submit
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
  const { language } = useLanguage();
  const copy = authCopy[language];

  return (
    <AuthLayout
      title={copy.login.title}
      subtitle={copy.login.subtitle}
    >
      <div className="space-y-4" aria-busy="true" aria-label={copy.common.loading_form}>
        <div className="h-[60px] animate-pulse rounded-xl bg-muted/60" />
        <div className="h-[60px] animate-pulse rounded-xl bg-muted/60" />
        <div className="h-11 animate-pulse rounded-xl bg-muted/60" />
      </div>
    </AuthLayout>
  );
}
