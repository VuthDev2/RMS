'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Loader2, Mail, Lock, User, Building } from 'lucide-react';
import { AuthLayout, AuthLink } from '@/components/auth/auth-layout';
import { AuthField } from '@/components/auth/auth-field';
import { AuthAlert } from '@/components/auth/auth-alert';
import { GoogleButton } from '@/components/auth/google-button';
import { Divider } from '@/components/auth/divider';
import { authClient } from '@/lib/auth/client';

export default function SignupPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    dorm: '',
    password: '',
    confirmPassword: '',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Invitation links arrive as /signup?email=staff@example.com
  useEffect(() => {
    const invited = new URLSearchParams(window.location.search).get('email');
    if (invited) setFormData((prev) => (prev.email ? prev : { ...prev, email: invited }));
  }, []);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (formData.password.length < 6) {
      setError('Password should be at least 6 characters');
      return;
    }
    setIsLoading(true);
    setError('');

    try {
      const { data, error: authError } = await authClient.signUp.email({
        email: formData.email,
        password: formData.password,
        name: formData.name,
      });

      if (authError) {
        setError(authError.message || 'Signup failed');
        return;
      }

      // Store in landlords table in Neon if needed or redirect directly
      window.location.href = '/dashboard/normal/meters';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create your account right now.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create landlord account"
      subtitle="Start managing your rental rooms, meters, and bills in minutes."
      containerClassName="max-w-[1240px]"
      formClassName="max-w-[500px]"
      footer={
        <>
          Already have an account? <AuthLink href="/login">Sign in</AuthLink>
        </>
      }
    >
      <div className="space-y-4">
        {error ? <AuthAlert variant="error">{error}</AuthAlert> : null}

        <form onSubmit={handleSignup} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <AuthField
              label="Full name"
              icon={User}
              type="text"
              autoComplete="name"
              placeholder="e.g. Sokha Chen"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />

            <AuthField
              label="Email address"
              icon={Mail}
              type="email"
              autoComplete="email"
              placeholder="you@gmail.com"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              required
            />
          </div>

          <AuthField
            label="Rental property name"
            icon={Building}
            type="text"
            autoComplete="organization"
            placeholder="e.g. Toul Kork Rental Rooms (បន្ទប់ជួល)"
            value={formData.dorm}
            onChange={(e) => setFormData({ ...formData, dorm: e.target.value })}
            required
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <AuthField
              label="Password"
              icon={Lock}
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              required
            />

            <AuthField
              label="Confirm"
              icon={Lock}
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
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
                Setting up your account…
              </>
            ) : (
              'Create landlord account'
            )}
          </Button>
        </form>

        <Divider />

        <GoogleButton onError={setError} />
      </div>
    </AuthLayout>
  );
}
