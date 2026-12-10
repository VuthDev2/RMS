'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Loader2, Mail, Lock, User, Building } from 'lucide-react';
import { AuthLayout, AuthLink } from '@/components/auth/auth-layout';
import { AuthField } from '@/components/auth/auth-field';
import { AuthAlert } from '@/components/auth/auth-alert';
import { GoogleButton } from '@/components/auth/google-button';
import { Divider } from '@/components/auth/divider';
import { authClient } from '@/lib/auth/client';
import { useLanguage } from '@/contexts/language-context';
import { authCopy } from '@/lib/i18n/auth';

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupPageContent />
    </Suspense>
  );
}

function SignupPageContent() {
  // Invitation links arrive as /signup?email=staff@example.com. Reading the
  // param during render gives the field its value immediately, and the Suspense
  // boundary above keeps prerendering from baking in an empty address.
  const searchParams = useSearchParams();
  const [formData, setFormData] = useState(() => ({
    name: '',
    email: searchParams.get('email') ?? '',
    dorm: '',
    password: '',
    confirmPassword: '',
  }));
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const { language } = useLanguage();
  const copy = authCopy[language];

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.password !== formData.confirmPassword) {
      setError(copy.signup.mismatch);
      return;
    }
    if (formData.password.length < 6) {
      setError(copy.signup.min_length);
      return;
    }
    setIsLoading(true);
    setError('');

    try {
      const { error: authError } = await authClient.signUp.email({
        email: formData.email,
        password: formData.password,
        name: formData.name,
      });

      if (authError) {
        setError(authError.message || copy.signup.failed);
        return;
      }

      // Store in landlords table in Neon if needed or redirect directly
      window.location.href = '/dashboard/meters';
    } catch (err) {
      setError(err instanceof Error ? err.message : copy.signup.unable);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      title={copy.signup.title}
      subtitle={copy.signup.subtitle}
      containerClassName="max-w-[1240px]"
      formClassName="max-w-[500px]"
      footer={
        <>
          {copy.signup.have_account} <AuthLink href="/login">{copy.signup.sign_in}</AuthLink>
        </>
      }
    >
      <div className="space-y-4">
        {error ? <AuthAlert variant="error">{error}</AuthAlert> : null}

        <form onSubmit={handleSignup} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <AuthField
              label={copy.common.full_name}
              icon={User}
              type="text"
              autoComplete="name"
              placeholder={copy.signup.name_placeholder}
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />

            <AuthField
              label={copy.common.email_address}
              icon={Mail}
              type="email"
              autoComplete="email"
              placeholder={copy.signup.email_placeholder}
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              required
            />
          </div>

          <AuthField
            label={copy.common.property_name}
            icon={Building}
            type="text"
            autoComplete="organization"
            placeholder={copy.signup.property_placeholder}
            value={formData.dorm}
            onChange={(e) => setFormData({ ...formData, dorm: e.target.value })}
            required
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <AuthField
              label={copy.common.password}
              icon={Lock}
              type="password"
              autoComplete="new-password"
              placeholder={copy.common.password_placeholder}
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              required
            />

            <AuthField
              label={copy.common.confirm_password}
              icon={Lock}
              type="password"
              autoComplete="new-password"
              placeholder={copy.common.password_placeholder}
              value={formData.confirmPassword}
              onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
              required
            />
          </div>

          <Button
            type="submit"
            disabled={isLoading}
            className="auth-primary mt-1.5 h-12 w-full rounded-xl bg-primary text-primary-foreground text-sm sm:text-base font-semibold shadow-xs hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="size-4 animate-spin mr-2" />
                {copy.signup.submitting}
              </>
            ) : (
              copy.signup.submit
            )}
          </Button>
        </form>

        <Divider />

        <GoogleButton onError={setError} />
      </div>
    </AuthLayout>
  );
}
