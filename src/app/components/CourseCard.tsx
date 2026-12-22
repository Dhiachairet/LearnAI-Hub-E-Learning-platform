import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowUpRightIcon } from '@heroicons/react/24/outline';
import { cn } from '../lib/cn';
import { CourseThumb } from './CourseThumb';
import { Avatar, Badge, LevelBadge, ProgressBar } from './ui';

export type CourseCardData = {
  _id: string;
  title: string;
  description?: string;
  category?: string;
  level?: string;
  thumbnail?: string | null;
  instructorName?: string | null;
  lessonCount?: number;
};

/**
 * Course tile used on the landing page, catalog and dashboards.
 * The title link covers the whole card; anything passed in `footer`
 * (buttons, links) stays clickable above it.
 */
export function CourseCard({
  course,
  index,
  href,
  progress,
  meta,
  footer,
  priority,
  className,
}: {
  course: CourseCardData;
  /** Shown as "№ 01" in the meta line */
  index?: number;
  /** Defaults to the course page; pass null for a card that isn't a link */
  href?: string | null;
  /** 0–100; renders a progress bar */
  progress?: number;
  /** Extra text for the mono meta line (defaults to lesson count) */
  meta?: ReactNode;
  /** Replaces the instructor row */
  footer?: ReactNode;
  priority?: boolean;
  className?: string;
}) {
  const link = href === undefined ? `/courses/${course._id}` : href;
  const titleText = (
    <span className="line-clamp-2 bg-[linear-gradient(currentColor,currentColor)] bg-[length:0%_1px] bg-[position:0_100%] bg-no-repeat transition-[background-size] duration-500 group-hover:bg-[length:100%_1px]">
      {course.title}
    </span>
  );
  const lessons =
    typeof course.lessonCount === 'number'
      ? `${course.lessonCount} ${course.lessonCount === 1 ? 'lesson' : 'lessons'}`
      : null;

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col rounded-2xl border border-line bg-card p-2',
        'transition-[border-color,transform] duration-300 ease-out hover:-translate-y-1 hover:border-line-strong',
        className,
      )}
    >
      <div className="relative aspect-[16/10] overflow-hidden rounded-xl">
        <CourseThumb
          src={course.thumbnail}
          title={course.title}
          category={course.category}
          priority={priority}
          className="absolute inset-0"
          imgClassName="transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2.5">
          {course.category ? (
            <Badge tone="neutral" className="border border-line/70 bg-card/90 backdrop-blur-sm">
              {course.category}
            </Badge>
          ) : (
            <span />
          )}
          <LevelBadge level={course.level} className="border border-line/40 backdrop-blur-sm" />
        </div>
      </div>

      <div className="flex flex-1 flex-col px-3 pb-3 pt-4">
        <p className="eyebrow flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
          {index !== undefined && <span>№ {String(index).padStart(2, '0')}</span>}
          {index !== undefined && (meta || lessons) && <span aria-hidden>·</span>}
          {meta ?? lessons ?? 'Self-paced'}
        </p>

        <h3 className="mt-2.5 font-display text-[26px] leading-[1.02] text-ink">
          {link ? (
            <Link href={link} className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ink">
              {titleText}
            </Link>
          ) : (
            titleText
          )}
        </h3>

        {course.description && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{course.description}</p>
        )}

        {typeof progress === 'number' && (
          <div className="mt-4 flex items-center gap-3">
            <ProgressBar value={progress} size="sm" label={`${course.title} progress`} />
            <span className="font-mono text-[11px] tabular-nums text-ink-2">{Math.round(progress)}%</span>
          </div>
        )}

        <div className="mt-auto pt-5">
          <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
            {footer ? (
              <div className="relative z-10 flex w-full flex-wrap items-center gap-2">{footer}</div>
            ) : (
              <>
                <span className="flex min-w-0 items-center gap-2 text-sm text-ink-2">
                  <Avatar name={course.instructorName || 'Instructor'} size="xs" tone="paper" />
                  <span className="truncate">{course.instructorName || 'LearnAI instructor'}</span>
                </span>
                <span
                  aria-hidden
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line text-ink transition-colors duration-300 group-hover:border-brand group-hover:bg-brand group-hover:text-brand-fg"
                >
                  <ArrowUpRightIcon className="h-4 w-4 transition-transform duration-300 group-hover:rotate-45" strokeWidth={1.8} />
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
