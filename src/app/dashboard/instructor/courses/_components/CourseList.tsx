'use client';

import {
  ArrowUpRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PencilSquareIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { CourseCard } from '@/app/components/CourseCard';
import { CourseThumb } from '@/app/components/CourseThumb';
import { Badge, Button, ButtonLink, Skeleton, buttonClasses, statusTone } from '@/app/components/ui';
import { cn } from '@/app/lib/cn';
import Link from 'next/link';
import { LEVELS, STATUS_LABEL, formatDate, plural, type InstructorCourse } from './course-model';

type Actions = {
  onEdit: (course: InstructorCourse) => void;
  onDelete: (course: InstructorCourse) => void;
};

const levelLabel = (level: string) => LEVELS.find((l) => l.value === level)?.label ?? level;
const previewHref = (course: InstructorCourse) => `/courses/${course._id}`;

// Shared column template for the wide (xl) table layout.
const COLUMNS = 'xl:grid-cols-[minmax(0,1fr)_9rem_6.5rem_auto]';

/** Hairline rows with a mono index — the default view. */
export function CourseRows({ courses, startIndex, onEdit, onDelete }: Actions & { courses: InstructorCourse[]; startIndex: number }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-card">
      <div className={cn('hidden gap-6 border-b border-line px-5 py-3 xl:grid', COLUMNS)}>
        <span className="eyebrow pl-9 text-muted">Course</span>
        <span className="eyebrow text-muted">Status</span>
        <span className="eyebrow text-muted">Content</span>
        <span className="eyebrow text-right text-muted">Actions</span>
      </div>
      <ul className="divide-y divide-line">
        {courses.map((course, i) => (
          <CourseRow key={course._id} course={course} index={startIndex + i + 1} onEdit={onEdit} onDelete={onDelete} />
        ))}
      </ul>
    </div>
  );
}

function CourseRow({ course, index, onEdit, onDelete }: Actions & { course: InstructorCourse; index: number }) {
  const status = (
    <Badge tone={statusTone(course.status)} dot>
      {STATUS_LABEL[course.status]}
    </Badge>
  );
  const content = `${plural(course.materials.length, 'material')} · ${plural(course.quizzes.length, 'question')}`;
  const students = plural(course.studentsEnrolled, 'student');

  return (
    <li
      className={cn(
        'grid gap-4 px-4 py-4 transition-colors duration-200 hover:bg-paper-2/60',
        'sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-5 xl:gap-6',
        COLUMNS,
      )}
    >
      <div className="flex min-w-0 items-start gap-3 sm:gap-4 xl:items-center">
        <span className="hidden w-5 shrink-0 pt-1 font-mono text-[11px] tabular-nums text-faint sm:block xl:pt-0">
          {String(index).padStart(2, '0')}
        </span>
        <Link
          href={previewHref(course)}
          tabIndex={-1}
          aria-hidden
          className="relative block aspect-[16/10] w-24 shrink-0 overflow-hidden rounded-xl border border-line sm:w-32"
        >
          {/* keyed so a new cover replaces a previously broken one */}
          <CourseThumb
            key={course.thumbnail}
            src={course.thumbnail}
            title={course.title}
            category={course.category}
            sizes="128px"
            className="absolute inset-0"
          />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="eyebrow truncate text-muted">
            {[course.category || 'Uncategorised', levelLabel(course.level)].join(' · ')}
          </p>
          <h3 className="mt-1.5 line-clamp-2 font-display text-[22px] leading-[1.05] text-ink sm:text-2xl">
            {course.title}
          </h3>
          {course.description && (
            <p className="mt-1 hidden truncate text-sm text-muted sm:block">{course.description}</p>
          )}
          {/* Compact meta for narrow layouts */}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2 xl:hidden">
            {status}
            <span className="font-mono text-[11px] tabular-nums text-muted">
              {content} · {students}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-muted">Updated {formatDate(course.updatedAt)}</span>
          </div>
        </div>
      </div>

      <div className="hidden space-y-2 xl:block">
        {status}
        <p className="font-mono text-[11px] tabular-nums text-muted">Updated {formatDate(course.updatedAt)}</p>
      </div>
      <div className="hidden font-mono text-[11px] leading-5 tabular-nums text-ink-2 xl:block">
        <p>{plural(course.materials.length, 'material')}</p>
        <p>{plural(course.quizzes.length, 'question')}</p>
        <p className="text-muted">{students}</p>
      </div>

      <div className="flex items-center justify-end gap-1">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onEdit(course)}
          leading={<PencilSquareIcon className="h-4 w-4" strokeWidth={1.7} />}
          aria-label={`Edit ${course.title}`}
        >
          Edit
        </Button>
        <ButtonLink
          href={previewHref(course)}
          variant="ghost"
          size="icon-sm"
          aria-label={`Preview ${course.title}`}
        >
          <ArrowUpRightIcon className="h-4 w-4" strokeWidth={1.7} />
        </ButtonLink>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => onDelete(course)}
          aria-label={`Delete ${course.title}`}
          title="Delete"
          className="hover:bg-danger-soft hover:text-danger"
        >
          <TrashIcon className="h-4 w-4" strokeWidth={1.7} />
        </Button>
      </div>
    </li>
  );
}

/** Card tiles, using the shared CourseCard. The card itself links to the preview. */
export function CourseGrid({ courses, startIndex, onEdit, onDelete }: Actions & { courses: InstructorCourse[]; startIndex: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {courses.map((course, i) => (
        <CourseCard
          key={`${course._id}:${course.thumbnail}`}
          index={startIndex + i + 1}
          href={previewHref(course)}
          course={{
            _id: course._id,
            title: course.title,
            description: course.description,
            category: course.category,
            level: course.level,
            thumbnail: course.thumbnail,
          }}
          meta={
            <>
              <span>
                {plural(course.materials.length, 'material')} · {plural(course.quizzes.length, 'question')}
              </span>
              <span aria-hidden>·</span>
              <span>Updated {formatDate(course.updatedAt)}</span>
            </>
          }
          footer={
            <>
              <Badge tone={statusTone(course.status)} dot>
                {STATUS_LABEL[course.status]}
              </Badge>
              <span className="font-mono text-[11px] tabular-nums text-muted">
                {plural(course.studentsEnrolled, 'student')}
              </span>
              <span className="ml-auto flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onEdit(course)}
                  aria-label={`Edit ${course.title}`}
                >
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => onDelete(course)}
                  aria-label={`Delete ${course.title}`}
                  title="Delete"
                  className="hover:bg-danger-soft hover:text-danger"
                >
                  <TrashIcon className="h-4 w-4" strokeWidth={1.7} />
                </Button>
              </span>
            </>
          }
        />
      ))}
    </div>
  );
}

export function ListSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-card" aria-busy="true" aria-label="Loading courses">
      <ul className="divide-y divide-line">
        {Array.from({ length: 4 }).map((_, i) => (
          <li key={i} className="flex items-center gap-4 px-5 py-4">
            <Skeleton className="aspect-[16/10] w-24 shrink-0 rounded-xl sm:w-32" />
            <div className="flex-1 space-y-2.5">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-5 w-3/5" />
              <Skeleton className="h-3 w-2/5" />
            </div>
            <Skeleton className="hidden h-8 w-20 rounded-full sm:block" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Page numbers with gaps, e.g. 1 … 4 5 6 … 12, so the bar fits a phone screen. */
function pageItems(page: number, totalPages: number): (number | 'gap')[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const shown = [...new Set([1, page - 1, page, page + 1, totalPages])]
    .filter((n) => n >= 1 && n <= totalPages)
    .sort((a, b) => a - b);
  const items: (number | 'gap')[] = [];
  shown.forEach((n, i) => {
    const prev = shown[i - 1];
    if (prev !== undefined && n - prev === 2) items.push(prev + 1);
    else if (prev !== undefined && n - prev > 2) items.push('gap');
    items.push(n);
  });
  return items;
}

export function Pagination({
  page,
  totalPages,
  total,
  pageSize,
  onChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <nav className="flex flex-col items-center justify-between gap-3 sm:flex-row" aria-label="Pagination">
      <p className="font-mono text-[11px] tabular-nums text-muted">
        {from}–{to} of {total} courses
      </p>
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          <ChevronLeftIcon className="h-4 w-4" strokeWidth={1.8} />
        </Button>
        {pageItems(page, totalPages).map((n, i) =>
          n === 'gap' ? (
            <span key={`gap-${i}`} aria-hidden className="w-6 text-center font-mono text-xs text-faint">
              …
            </span>
          ) : (
            <button
              key={n}
              type="button"
              onClick={() => onChange(n)}
              aria-current={n === page ? 'page' : undefined}
              aria-label={`Page ${n}`}
              className={cn(
                buttonClasses(n === page ? 'primary' : 'ghost', 'icon-sm'),
                'font-mono text-xs tabular-nums',
              )}
            >
              {n}
            </button>
          ),
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Next page"
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
        >
          <ChevronRightIcon className="h-4 w-4" strokeWidth={1.8} />
        </Button>
      </div>
    </nav>
  );
}
