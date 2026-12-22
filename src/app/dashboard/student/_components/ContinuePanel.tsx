import type { ReactNode } from 'react';
import { ArrowRightIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { CourseThumb } from '@/app/components/CourseThumb';
import { ButtonLink, Eyebrow, ProgressBar } from '@/app/components/ui';
import { cn } from '@/app/lib/cn';
import { lessonsLabel } from './course';
import { plural, relativeTime } from './format';
import type { EnrolledCourse } from './types';

function NightFrame({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section
      aria-label="Continue learning"
      className={cn(
        'on-night relative overflow-hidden rounded-2xl border border-night-line bg-night text-bone',
        className,
      )}
    >
      <div aria-hidden className="dot-grid-night pointer-events-none absolute inset-0 opacity-50" />
      <div className="relative">{children}</div>
    </section>
  );
}

/**
 * Night panel for the most recently opened unfinished course. With nothing
 * left to resume it becomes a nudge towards the catalog.
 */
export function ContinuePanel({
  course,
  completedCount,
  unfinishedCount,
}: {
  course: EnrolledCourse | null;
  completedCount: number;
  /** Unfinished enrollments, including ones that can't be opened right now */
  unfinishedCount: number;
}) {
  if (!course) {
    const allDone = unfinishedCount === 0 && completedCount > 0;
    return (
      <NightFrame className="p-6 sm:p-8">
        <div className="flex h-full flex-col">
          <Eyebrow tone="brand">{allDone ? 'All caught up' : 'Continue learning'}</Eyebrow>
          <h2 className="mt-4 max-w-md font-display text-[36px] leading-[1.02] text-bone sm:text-[44px]">
            {allDone ? (
              <>
                Every course, <em>finished</em>.
              </>
            ) : (
              <>
                Nothing to <em>resume</em> right now.
              </>
            )}
          </h2>
          <p className="mt-3 max-w-md text-[15px] leading-relaxed text-bone-muted">
            {allDone
              ? `You've completed ${plural(completedCount, 'course')}. Your certificates live on each course page.`
              : 'Your unfinished courses can’t be opened right now. Find something new in the catalog.'}
          </p>
          <div className="mt-auto pt-8">
            <ButtonLink
              href="/courses"
              variant="accent"
              leading={<MagnifyingGlassIcon className="h-4 w-4" strokeWidth={1.8} />}
            >
              Browse courses
            </ButtonLink>
          </div>
        </div>
      </NightFrame>
    );
  }

  const active = relativeTime(course.lastAccessed);
  const started = course.progress > 0;

  return (
    <NightFrame className="p-3">
      <div className="grid gap-5 sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="relative aspect-[16/10] overflow-hidden rounded-xl sm:aspect-[4/3] sm:self-start">
          <CourseThumb
            src={course.thumbnail}
            title={course.title}
            category={course.category}
            sizes="(min-width: 1280px) 340px, (min-width: 640px) 45vw, 100vw"
            priority
            className="absolute inset-0"
          />
        </div>

        <div className="flex min-w-0 flex-col px-3 pb-3 sm:px-1 sm:py-3 sm:pr-4">
          <Eyebrow tone="brand">{started ? 'Continue learning' : 'Ready to start'}</Eyebrow>
          <h2 className="mt-3 line-clamp-3 font-display text-[30px] leading-[1.02] text-bone sm:text-[34px]">
            {course.title}
          </h2>
          <p className="mt-2 truncate text-sm text-bone-muted">with {course.instructor.name}</p>

          {course.nextLesson && (
            <p className="mt-4 flex min-w-0 items-baseline gap-2 text-sm text-bone">
              <span className="eyebrow shrink-0 text-bone-muted">{started ? 'Up next' : 'First lesson'}</span>
              <span className="truncate">{course.nextLesson}</span>
            </p>
          )}

          <div className="mt-auto pt-6">
            <div className="mb-2 flex items-center justify-between gap-3 font-mono text-[11px] tabular-nums text-bone-muted">
              <span>{lessonsLabel(course)}</span>
              <span className="text-bone">{course.progress}%</span>
            </div>
            <ProgressBar value={course.progress} tone="night" label={`${course.title} progress`} />
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
              <ButtonLink
                href={`/courses/${course._id}`}
                variant="accent"
                trailing={<ArrowRightIcon className="h-4 w-4" strokeWidth={1.8} />}
              >
                {started ? 'Continue' : 'Start course'}
              </ButtonLink>
              {active && <span className="font-mono text-[11px] text-bone-muted">Last active {active}</span>}
            </div>
          </div>
        </div>
      </div>
    </NightFrame>
  );
}
