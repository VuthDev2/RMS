'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2, Mail, ArrowLeft } from 'lucide-react';
import { AuthLayout, AuthLink } from '@/components/auth/auth-layout';
import { AuthField } from '@/components/auth/auth-field';
import { AuthAlert } from '@/components/auth/auth-alert';
import { createClient } from '@/lib/supabase/client';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [error, setError] = useState('');

  const handleSendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    try {
      const supabase = createClient();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset`,
      });
      if (resetError) {
        setError(resetError.message);
      } else {
        setIsSent(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send a reset link right now.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Reset password"
      subtitle="Enter the email associated with your account and we will send you a reset link."
      footer={
        <div className="flex items-center justify-center gap-1.5">
          <ArrowLeft className="size-3 text-muted-foreground" />
          <AuthLink href="/login">Back to sign in</AuthLink>
        </div>
      }
    >
      <div className="space-y-4">
        {error ? <AuthAlert variant="error">{error}</AuthAlert> : null}

        {isSent ? (
          <AuthAlert variant="success">
            Reset link sent — check your inbox for {email || 'your email address'}.
          </AuthAlert>
        ) : null}

        <form onSubmit={handleSendReset} className="space-y-3.5">
          <AuthField
            label="Email address"
            icon={Mail}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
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
                Sending link…
              </>
            ) : isSent ? (
              'Resend reset link'
            ) : (
              'Send reset link'
            )}
          </Button>
        </form>
      </div>
    </AuthLayout>
  );
}
