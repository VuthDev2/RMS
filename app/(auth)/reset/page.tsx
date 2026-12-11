'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Loader2, Lock, ArrowLeft } from 'lucide-react';
import { AuthLayout, AuthLink } from '@/components/auth/auth-layout';
import { AuthField } from '@/components/auth/auth-field';
import { AuthAlert } from '@/components/auth/auth-alert';
import { authClient } from '@/lib/auth/client';
import { useLanguage } from '@/contexts/language-context';
import { authCopy } from '@/lib/i18n/auth';

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordContent />
    </Suspense>
  );
}

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const tokenError = searchParams.get('error');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const { language } = useLanguage();
  const copy = authCopy[language];

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || tokenError) {
      setError(copy.reset.unable);
      return;
    }
    if (password !== confirmPassword) {
      setError(copy.reset.mismatch);
      return;
    }
    if (password.length < 8) {
      setError(copy.reset.min_length);
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      const { error: updateError } = await authClient.resetPassword({
        newPassword: password,
        token,
      });
      if (updateError) {
        setError(updateError.message || copy.reset.unable);
        return;
      }
      router.push('/login?reset=success');
    } catch (err) {
      setError(err instanceof Error ? err.message : copy.reset.unable);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      title={copy.reset.title}
      subtitle={copy.reset.subtitle}
      footer={
        <div className="flex items-center justify-center gap-1.5">
          <ArrowLeft className="size-3 text-muted-foreground" />
          <AuthLink href="/login">{copy.reset.back_to_sign_in}</AuthLink>
        </div>
      }
    >
      <div className="space-y-4">
        {error ? <AuthAlert variant="error">{error}</AuthAlert> : null}

        <form onSubmit={handleReset} className="space-y-3.5">
          <AuthField
            label={copy.common.new_password}
            icon={Lock}
            type="password"
            autoComplete="new-password"
            placeholder={copy.common.password_placeholder}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            hint={copy.reset.hint}
            required
          />

          <AuthField
            label={copy.common.confirm_password}
            icon={Lock}
            type="password"
            autoComplete="new-password"
            placeholder={copy.common.password_placeholder}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />

          <Button
            type="submit"
            disabled={isLoading}
            className="auth-primary h-12 w-full rounded-xl bg-primary text-primary-foreground text-sm sm:text-base font-semibold shadow-xs hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="size-4 animate-spin mr-2" />
                {copy.reset.submitting}
              </>
            ) : (
              copy.reset.submit
            )}
          </Button>
        </form>
      </div>
    </AuthLayout>
  );
}
