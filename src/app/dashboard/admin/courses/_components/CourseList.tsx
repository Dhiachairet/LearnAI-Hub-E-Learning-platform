'use client';

import { EyeIcon, TrashIcon, UserGroupIcon } from '@heroicons/react/24/outline';
import { CourseThumb } from '@/app/components/CourseThumb';
import { Button, Panel } from '@/app/components/ui';
import { cn } from '@/app/lib/cn';
import { StatusActions, StatusBadge } from './StatusControls';
import {
  formatCount,
  formatDate,
  instructorOf,
  joinMeta,
  levelLabel,
  materialCount,
  plural,
  quizSummary,
  studentsOf,
  DELETED_INSTRUCTOR,
  type AdminCourse,
  type BusyKind,
  type CourseStatus,
} from './course-utils';

export type CourseItemHandlers = {
  onReview: (course: AdminCourse) => void;
  onChangeStatus: (course: AdminCourse, to: CourseStatus) => void;
  onDelete: (course: AdminCourse) => void;
};

// One grid for every width: stacked (thumb | details, actions below) on
// small screens, a ledger row with fixed columns from xl up.
const XL_COLUMNS = 'xl:grid-cols-[2rem_5.5rem_minmax(0,1fr)_5.5rem_6.5rem_16rem]';


export function CourseList({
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
    <Panel padded={false} className="overflow-hidden">
      <div
        className={cn(
          'eyebrow hidden gap-x-4 border-b border-line px-5 py-3 text-muted xl:grid',
          XL_COLUMNS,
        )}
      >
        <span>#</span>
        <span className="col-span-2">Course</span>
        <span>Students</span>
        <span>Status</span>
        <span className="text-right">Actions</span>
      </div>
      <ul className="divide-y divide-line">
        {courses.map((course, i) => (
          <CourseRow
            key={course._id}
            course={course}
            index={startIndex + i + 1}
            busy={busy[course._id]}
            {...handlers}
          />
        ))}
      </ul>
    </Panel>
  );
}

function CourseRow({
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
  const students = studentsOf(course);
  const number = String(index).padStart(2, '0');
  const category = course.category?.trim() || 'Uncategorised';
  const level = levelLabel(course.level);
  const description = course.description?.trim();
  const quiz = quizSummary(course);

  return (
    <li
      className={cn(
        'grid items-start gap-x-4 gap-y-3 px-4 py-4 transition-colors duration-200 hover:bg-paper-2/60 sm:px-5',
        "grid-cols-[4.5rem_minmax(0,1fr)] [grid-template-areas:'thumb_main'_'actions_actions']",
        "sm:grid-cols-[7rem_minmax(0,1fr)] sm:[grid-template-areas:'thumb_main'_'thumb_actions']",
        "xl:items-center xl:[grid-template-areas:'index_thumb_main_meta_status_actions']",
        XL_COLUMNS,
        busy && 'opacity-70',
      )}
    >
      <span className="hidden font-mono text-xs tabular-nums text-muted [grid-area:index] xl:block">{number}</span>

      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={() => onReview(course)}
        className="relative block aspect-[4/3] w-full overflow-hidden rounded-xl border border-line text-left [grid-area:thumb]"
      >
        <CourseThumb
          src={course.thumbnail}
          title={course.title}
          category={course.category}
          sizes="112px"
          size="sm"
          className="absolute inset-0"
        />
      </button>

      <div className="min-w-0 [grid-area:main]">
        <div className="flex items-start justify-between gap-3">
          <p className="eyebrow min-w-0 truncate pt-0.5 text-muted">
            <span className="xl:hidden">{joinMeta(number, category, level)}</span>
            <span className="hidden xl:inline">{joinMeta(category, level, formatDate(course.createdAt))}</span>
          </p>
          <StatusBadge status={course.status} className="shrink-0 xl:hidden" />
        </div>
        <h3 className="mt-1.5">
          <button
            type="button"
            onClick={() => onReview(course)}
            className="line-clamp-2 text-left font-display text-[21px] leading-[1.08] text-ink decoration-1 underline-offset-4 hover:underline sm:text-[22px]"
          >
            {course.title}
          </button>
        </h3>
        {description && <p className="mt-1 hidden truncate text-[13px] text-muted sm:block">{description}</p>}
        <p className="mt-1.5 truncate text-[13px] text-muted">
          {instructor ? (
            <>
              by <span className="text-ink-2">{instructor.name}</span>
              {instructor.email && <span className="hidden sm:inline"> · {instructor.email}</span>}
            </>
          ) : (
            <span className="italic">{DELETED_INSTRUCTOR}</span>
          )}
        </p>
        <p className="mt-1 font-mono text-[11px] tabular-nums text-muted">
          <span className="xl:hidden">{joinMeta(plural(students, 'student'), quiz, formatDate(course.createdAt))}</span>
          <span className="hidden xl:inline">{joinMeta(plural(materialCount(course), 'material'), quiz)}</span>
        </p>
      </div>

      <p className="hidden items-center gap-1.5 text-sm tabular-nums text-ink [grid-area:meta] xl:flex">
        <UserGroupIcon className="h-4 w-4 text-muted" strokeWidth={1.6} aria-hidden />
        {formatCount(students)}
        <span className="sr-only"> {students === 1 ? 'student' : 'students'}</span>
      </p>

      <div className="hidden [grid-area:status] xl:block">
        <StatusBadge status={course.status} />
      </div>

      <div className="flex flex-wrap items-center gap-1.5 [grid-area:actions] xl:justify-end">
        <StatusActions course={course} busy={busy} onChangeStatus={onChangeStatus} />
        <Button variant="outline" size="sm" onClick={() => onReview(course)} className="xl:hidden">
          Review
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => onReview(course)}
          aria-label={`Review ${course.title}`}
          title="Review"
          className="hidden xl:inline-flex"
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
          className="ml-auto text-muted hover:bg-danger-soft hover:text-danger xl:ml-0"
        >
          {busy !== 'delete' && <TrashIcon className="h-[18px] w-[18px]" strokeWidth={1.6} />}
        </Button>
      </div>
    </li>
  );
}
