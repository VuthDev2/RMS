'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Loader2, Lock, ArrowLeft } from 'lucide-react';
import { AuthLayout, AuthLink } from '@/components/auth/auth-layout';
import { AuthField } from '@/components/auth/auth-field';
import { AuthAlert } from '@/components/auth/auth-alert';
import { createClient } from '@/lib/supabase/client';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(updateError.message);
        return;
      }
      router.push('/login?reset=success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset your password right now.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Set new password"
      subtitle="Choose a secure password that is at least 8 characters long."
      footer={
        <div className="flex items-center justify-center gap-1.5">
          <ArrowLeft className="size-3 text-muted-foreground" />
          <AuthLink href="/login">Back to sign in</AuthLink>
        </div>
      }
    >
      <div className="space-y-4">
        {error ? <AuthAlert variant="error">{error}</AuthAlert> : null}

        <form onSubmit={handleReset} className="space-y-3.5">
          <AuthField
            label="New password"
            icon={Lock}
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            hint="At least 8 characters."
            required
          />

          <AuthField
            label="Confirm password"
            icon={Lock}
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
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
                Updating password…
              </>
            ) : (
              'Update password'
            )}
          </Button>
        </form>
      </div>
    </AuthLayout>
  );
}
