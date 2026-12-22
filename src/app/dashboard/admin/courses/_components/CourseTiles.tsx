'use client';

import { EyeIcon, TrashIcon } from '@heroicons/react/24/outline';
import { CourseThumb } from '@/app/components/CourseThumb';
import { Button, LevelBadge } from '@/app/components/ui';
import { cn } from '@/app/lib/cn';
import type { CourseItemHandlers } from './CourseList';
import { StatusActions, StatusBadge } from './StatusControls';
import {
  formatDate,
  instructorOf,
  joinMeta,
  plural,
  quizSummary,
  studentsOf,
  DELETED_INSTRUCTOR,
  type AdminCourse,
  type BusyKind,
} from './course-utils';

export function CourseTiles({
  courses,
  startIndex,
  busy,
  ...handlers
}: {
  courses: AdminCourse[];
  startIndex: number;
  busy: Record<string, BusyKind>;
} & CourseItemHandlers) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {courses.map((course, i) => (
        <li key={course._id}>
          <CourseTile course={course} index={startIndex + i + 1} busy={busy[course._id]} {...handlers} />
        </li>
      ))}
    </ul>
  );
}

function CourseTile({
  course,
  index,
  busy,
  onReview,
  onChangeStatus,
  onDelete,
}: {
  course: AdminCourse;
  index: number;
  busy?: BusyKind;
} & CourseItemHandlers) {
  const instructor = instructorOf(course);

  return (
    <article
      className={cn(
        'group flex h-full flex-col rounded-2xl border border-line bg-card p-2 transition-[border-color,opacity] duration-300 hover:border-line-strong',
        busy && 'opacity-70',
      )}
    >
      <div className="relative">
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          onClick={() => onReview(course)}
          className="relative block aspect-[16/10] w-full overflow-hidden rounded-xl text-left"
        >
          <CourseThumb
            src={course.thumbnail}
            title={course.title}
            category={course.category}
            sizes="(min-width: 1280px) 30vw, (min-width: 640px) 45vw, 100vw"
            className="absolute inset-0"
            imgClassName="transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />
        </button>
        {/* Outside the aria-hidden button so screen readers still hear the status. */}
        <span className="pointer-events-none absolute right-2.5 top-2.5">
          <StatusBadge status={course.status} className="border border-card/60" />
        </span>
      </div>

      <div className="flex flex-1 flex-col px-3 pb-3 pt-4">
        <p className="eyebrow truncate text-muted">
          № {String(index).padStart(2, '0')}
          {course.category && ` · ${course.category}`}
        </p>
        <h3 className="mt-2">
          <button
            type="button"
            onClick={() => onReview(course)}
            className="line-clamp-2 text-left font-display text-[24px] leading-[1.04] text-ink decoration-1 underline-offset-4 hover:underline"
          >
            {course.title}
          </button>
        </h3>
        {course.description?.trim() && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{course.description}</p>
        )}
        <p className="mt-2 truncate text-sm text-muted">
          {instructor ? (
            <>
              by <span className="text-ink-2">{instructor.name}</span>
            </>
          ) : (
            <span className="italic">{DELETED_INSTRUCTOR}</span>
          )}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <LevelBadge level={course.level} />
          <span className="font-mono text-[11px] tabular-nums text-muted">
            {joinMeta(plural(studentsOf(course), 'student'), quizSummary(course), formatDate(course.createdAt))}
          </span>
        </div>

        <div className="mt-auto pt-5">
          <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-4">
            <StatusActions course={course} busy={busy} onChangeStatus={onChangeStatus} />
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => onReview(course)}
              aria-label={`Review ${course.title}`}
              title="Review"
            >
              <EyeIcon className="h-[18px] w-[18px]" strokeWidth={1.6} />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => onDelete(course)}
              disabled={Boolean(busy)}
              loading={busy === 'delete'}
              aria-label={`Delete ${course.title}`}
              title="Delete"
              className="ml-auto text-muted hover:bg-danger-soft hover:text-danger"
            >
              {busy !== 'delete' && <TrashIcon className="h-[18px] w-[18px]" strokeWidth={1.6} />}
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}
