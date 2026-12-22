import { ArrowPathIcon } from '@heroicons/react/24/outline';
import { Button, Notice, Skeleton } from '@/app/components/ui';

function HeaderSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-3 w-28" />
      <Skeleton className="h-11 w-72 max-w-full" />
      <Skeleton className="h-4 w-96 max-w-full" />
    </div>
  );
}

function CardSkeleton() {
  return (
    <div className="rounded-2xl border border-line bg-card p-2">
      <Skeleton className="aspect-[16/10] w-full rounded-xl" />
      <div className="space-y-3 px-3 pb-3 pt-4">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-6 w-4/5" />
        <Skeleton className="h-1 w-full" />
        <Skeleton className="h-8 w-full" />
      </div>
    </div>
  );
}

export function OverviewSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your dashboard" className="space-y-8">
      <HeaderSkeleton />
      <Skeleton className="h-[150px] w-full rounded-2xl" />
      <div className="grid gap-6 xl:grid-cols-12">
        <Skeleton className="h-[280px] rounded-2xl xl:col-span-7" />
        <Skeleton className="h-[280px] rounded-2xl xl:col-span-5" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    </div>
  );
}

export function CoursesSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your courses" className="space-y-8">
      <HeaderSkeleton />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-10 w-80 max-w-full rounded-full" />
        <Skeleton className="h-8 w-20 rounded-full" />
      </div>
      <Skeleton className="h-11 w-full rounded-xl" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    </div>
  );
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Notice tone="danger" title="We couldn't load your courses">
      <p>{message}</p>
      <Button
        variant="outline"
        size="sm"
        className="mt-3"
        onClick={onRetry}
        leading={<ArrowPathIcon className="h-4 w-4" strokeWidth={1.8} />}
      >
        Try again
      </Button>
    </Notice>
  );
}
