import { Asterisk, DisplayHeading, Skeleton } from '../../components/ui';

export type CatalogCount = { shown: number; total: number; filtered: boolean } | 'loading' | 'error';

const pad = (n: number) => String(n).padStart(2, '0');

/** Title block of the catalogue with the live "shown / total" counter. */
export function CatalogHeader({ count }: { count: CatalogCount }) {
  return (
    <header className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-16">
      <div className="min-w-0">
        <p className="eyebrow inline-flex items-center gap-2 text-muted">
          <Asterisk className="h-3 w-3 text-ink" />
          Catalogue
        </p>
        <DisplayHeading as="h1" size="xl" className="mt-5 text-ink">
          Courses worth <em>finishing</em>.
        </DisplayHeading>
        <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-muted sm:text-base">
          Self-paced, expert-led courses with quizzes and certificates — and an AI tutor that knows exactly which
          lesson you&apos;re on.
        </p>
      </div>

      <div className="flex items-end gap-4 border-t border-line pt-5 lg:flex-col lg:items-end lg:gap-3 lg:border-t-0 lg:pt-0">
        <p className="eyebrow pb-2 text-muted max-lg:order-2 lg:pb-0">
          {count === 'loading' || count === 'error'
            ? 'Courses'
            : count.filtered
              ? 'Showing'
              : count.total === 1
                ? 'Course'
                : 'Courses'}
        </p>
        {count === 'loading' ? (
          <Skeleton className="h-[64px] w-36 rounded-xl sm:h-[84px] sm:w-44" />
        ) : (
          <p aria-hidden className="font-display leading-[0.8] tabular-nums text-ink">
            <span className="text-[72px] sm:text-[104px]">{count === 'error' ? '—' : pad(count.shown)}</span>
            {count !== 'error' && count.filtered && (
              <span className="ml-1 text-3xl text-muted sm:text-4xl">/{pad(count.total)}</span>
            )}
          </p>
        )}
        <p className="sr-only" aria-live="polite">
          {count === 'loading'
            ? 'Loading courses'
            : count === 'error'
              ? 'Courses could not be loaded'
              : `Showing ${count.shown} of ${count.total} ${count.total === 1 ? 'course' : 'courses'}`}
        </p>
      </div>
    </header>
  );
}
