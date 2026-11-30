'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2, ShieldCheck } from 'lucide-react';
import { AuthLayout, AuthLink } from '@/components/auth/auth-layout';
import { AuthField } from '@/components/auth/auth-field';
import { useLanguage } from '@/contexts/language-context';
import { authCopy } from '@/lib/i18n/auth';

export default function VerifyPage() {
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { language } = useLanguage();
  const copy = authCopy[language];

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      window.location.href = '/reset';
    }, 1000);
  };

  return (
    <AuthLayout
      title={copy.verify.title}
      subtitle={copy.verify.subtitle}
      footer={
        <>
          {copy.verify.no_code} <AuthLink href="/forgot">{copy.verify.send_again}</AuthLink>
        </>
      }
    >
      <form onSubmit={handleVerify} className="space-y-4">
        <AuthField
          label={copy.common.code}
          icon={ShieldCheck}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="000000"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="font-mono text-base tracking-[0.4em] text-center"
          hint={copy.verify.hint}
          required
        />

        <Button
          type="submit"
          disabled={isLoading || code.length < 6}
          className="auth-primary h-12 w-full rounded-xl bg-primary text-primary-foreground text-sm sm:text-base font-semibold shadow-xs hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
        >
          {isLoading ? (
            <>
              <Loader2 className="size-4 animate-spin mr-2" />
              {copy.verify.submitting}
            </>
          ) : (
            copy.verify.submit
          )}
        </Button>
      </form>
    </AuthLayout>
  );
}
