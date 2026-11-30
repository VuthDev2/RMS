'use client';

import { useEffect } from 'react';
import { ErrorState } from '@/components/system/error-state';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-screen bg-background">
      <ErrorState error={error} reset={reset} scope="dashboard" />
    </div>
  );
}
