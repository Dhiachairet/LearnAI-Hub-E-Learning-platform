import { Skeleton } from '../../components/ui';
import { CatalogHeader } from './CatalogHeader';

export const GRID_CLASS = 'grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-y-8';

function CourseCardSkeleton() {
  return (
    <div className="flex flex-col rounded-2xl border border-line bg-card p-2">
      <Skeleton className="aspect-[16/10] w-full rounded-xl" />
      <div className="px-3 pb-3 pt-4">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="mt-4 h-6 w-4/5" />
        <Skeleton className="mt-2 h-6 w-1/2" />
        <Skeleton className="mt-4 h-3.5 w-full" />
        <Skeleton className="mt-2 h-3.5 w-2/3" />
        <div className="mt-6 flex items-center justify-between border-t border-line pt-4">
          <div className="flex items-center gap-2">
            <Skeleton className="h-6 w-6 rounded-full" />
            <Skeleton className="h-3.5 w-28" />
          </div>
          <Skeleton className="h-8 w-8 rounded-full" />
        </div>
      </div>
    </div>
  );
}

export function CourseGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading courses" className={GRID_CLASS}>
      {Array.from({ length: count }, (_, i) => (
        <CourseCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** Placeholder for the whole catalogue while the search params resolve. */
export function CatalogFallback() {
  return (
    <>
      <CatalogHeader count="loading" />
      <div className="mt-12 sm:mt-16">
        <Skeleton className="h-[113px] w-full rounded-2xl md:h-14" />
        <Skeleton className="mt-6 h-11 w-full max-w-xl rounded-full" />
      </div>
      <div className="mt-8">
        <CourseGridSkeleton />
      </div>
    </>
  );
}
