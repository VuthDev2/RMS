import { PageSkeleton } from '@/components/system/page-skeleton';

export default function RootLoading() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <PageSkeleton variant="dashboard" />
    </div>
  );
}
