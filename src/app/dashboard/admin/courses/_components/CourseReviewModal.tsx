'use client';

import { useId, useState, type ReactNode } from 'react';
import { ArrowTopRightOnSquareIcon, CheckIcon, TrashIcon } from '@heroicons/react/24/outline';
import { CourseThumb } from '@/app/components/CourseThumb';
import { Badge, Button, LevelBadge, Modal, Select, buttonClasses } from '@/app/components/ui';
import { cn } from '@/app/lib/cn';
import { StatusActions, StatusBadge } from './StatusControls';
import {
  COURSE_STATUSES,
  DELETED_INSTRUCTOR,
  STATUS_OPTION_LABEL,
  formatCount,
  formatDate,
  instructorOf,
  isCourseStatus,
  isValidAnswer,
  materialMeta,
  safeHref,
  studentsOf,
  urlLabel,
  type AdminCourse,
  type BusyKind,
  type CourseStatus,
} from './course-utils';

export function CourseReviewModal({
  course,
  busy,
  notice,
  onClose,
  onChangeStatus,
  onDelete,
}: {
  course: AdminCourse | null;
  busy?: BusyKind;
  /** Result of the last action, shown at the top of the dialog */
  notice?: ReactNode;
  onClose: () => void;
  onChangeStatus: (course: AdminCourse, to: CourseStatus) => void;
  onDelete: (course: AdminCourse) => void;
}) {
  const instructor = course ? instructorOf(course) : null;

  return (
    <Modal
      open={Boolean(course)}
      onClose={onClose}
      size="xl"
      eyebrow="Course review"
      title={course?.title}
      description={
        course ? (
          <>
            by {instructor ? instructor.name : <span className="italic">{DELETED_INSTRUCTOR}</span>}
            {course.category && <> · {course.category}</>}
          </>
        ) : undefined
      }
      footer={
        course ? (
          <>
            <Button
              variant="ghost"
              onClick={() => onDelete(course)}
              disabled={Boolean(busy)}
              leading={<TrashIcon className="h-4 w-4" strokeWidth={1.7} />}
              className="mr-auto text-danger hover:bg-danger-soft hover:text-danger"
            >
              Delete
            </Button>
            <StatusActions course={course} busy={busy} onChangeStatus={onChangeStatus} size="md" loud />
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </>
        ) : undefined
      }
    >
      {course && (
        <div className="space-y-8 pb-2">
          {notice}
          <Overview course={course} />
          <Materials course={course} />
          <Quiz course={course} />
          <StatusPicker
            key={`${course._id}:${course.status}`}
            course={course}
            busy={busy}
            onChangeStatus={onChangeStatus}
          />
        </div>
      )}
    </Modal>
  );
}

function Overview({ course }: { course: AdminCourse }) {
  const instructor = instructorOf(course);
  const thumbHref = safeHref(course.thumbnail);
  const materials = course.materials?.length ?? 0;
  const questions = course.quizzes?.length ?? 0;

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
      <div>
        <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-line">
          <CourseThumb
            src={course.thumbnail}
            title={course.title}
            category={course.category}
            sizes="(min-width: 768px) 300px, 100vw"
            className="absolute inset-0"
          />
        </div>
        {thumbHref ? (
          <a
            href={thumbHref}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 flex items-center gap-1.5 font-mono text-[11px] text-muted hover:text-ink"
          >
            <span className="truncate">{urlLabel(course.thumbnail)}</span>
            <ArrowTopRightOnSquareIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} aria-hidden />
            <span className="sr-only">(opens the thumbnail in a new tab)</span>
          </a>
        ) : (
          <p className="mt-2 font-mono text-[11px] text-muted">No thumbnail uploaded</p>
        )}
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={course.status} />
          <LevelBadge level={course.level} />
          {course.category && <Badge tone="outline">{course.category}</Badge>}
        </div>

        <p className="eyebrow mb-2 mt-5 text-muted">Description</p>
        {course.description?.trim() ? (
          <p className="whitespace-pre-line break-words text-[15px] leading-relaxed text-ink-2">{course.description}</p>
        ) : (
          <p className="text-[15px] text-muted">No description provided.</p>
        )}

        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-5 sm:grid-cols-3">
          <Detail label="Instructor" className="col-span-2 sm:col-span-1">
            {instructor ? (
              <>
                <span className="block truncate">{instructor.name}</span>
                {instructor.email && (
                  <a
                    href={`mailto:${instructor.email}`}
                    className="block truncate text-[13px] text-muted hover:text-ink hover:underline"
                  >
                    {instructor.email}
                  </a>
                )}
              </>
            ) : (
              <span className="italic text-muted">{DELETED_INSTRUCTOR}</span>
            )}
          </Detail>
          <Detail label="Students">{formatCount(studentsOf(course))}</Detail>
          <Detail label="Content">
            {formatCount(materials)} {materials === 1 ? 'material' : 'materials'}
            <span className="block text-[13px] text-muted">
              {questions ? `${formatCount(questions)} quiz ${questions === 1 ? 'question' : 'questions'}` : 'No quiz'}
            </span>
          </Detail>
          <Detail label="Created">{formatDate(course.createdAt) || '—'}</Detail>
          <Detail label="Last updated">{formatDate(course.updatedAt) || '—'}</Detail>
        </dl>
      </div>
    </div>
  );
}

function Detail({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn('min-w-0', className)}>
      <dt className="eyebrow text-muted">{label}</dt>
      <dd className="mt-1.5 text-sm tabular-nums text-ink">{children}</dd>
    </div>
  );
}

function SectionTitle({ title, meta }: { title: string; meta?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line pb-3">
      <h3 className="text-lg font-semibold tracking-tight text-ink">{title}</h3>
      {meta && <span className="font-mono text-xs tabular-nums text-muted">{meta}</span>}
    </div>
  );
}

function Materials({ course }: { course: AdminCourse }) {
  const materials = Array.isArray(course.materials) ? course.materials : [];

  return (
    <section>
      <SectionTitle title="Materials" meta={materials.length ? formatCount(materials.length) : undefined} />
      {materials.length === 0 ? (
        <p className="py-6 text-sm text-muted">No materials uploaded yet.</p>
      ) : (
        <ol className="divide-y divide-line">
          {materials.map((material, i) => {
            const { label, Icon } = materialMeta(material.type);
            const href = safeHref(material.url);
            const title = material.title?.trim() || 'Untitled material';
            return (
              <li key={material._id ?? i} className="flex items-start gap-3 py-3.5">
                <span className="hidden w-6 shrink-0 pt-2.5 font-mono text-[11px] tabular-nums text-faint sm:block">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-paper-2 text-ink-2">
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.6} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[15px] font-medium leading-snug text-ink">{title}</p>
                  <p className="mt-0.5 break-words text-[13px] text-muted">
                    <span className="eyebrow text-[10px]">{label}</span>
                    {material.description?.trim() && <> · {material.description}</>}
                  </p>
                  {href && <p className="mt-1 truncate font-mono text-[11px] text-faint">{urlLabel(material.url)}</p>}
                </div>
                {href ? (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${title} in a new tab`}
                    className={buttonClasses('outline', 'sm', 'shrink-0')}
                  >
                    Open
                    <ArrowTopRightOnSquareIcon className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden />
                  </a>
                ) : (
                  <Badge tone={material.url?.trim() ? 'danger' : 'warning'} className="shrink-0">
                    {material.url?.trim() ? 'Unsafe link' : 'Missing link'}
                  </Badge>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function Quiz({ course }: { course: AdminCourse }) {
  const quizzes = Array.isArray(course.quizzes) ? course.quizzes : [];

  return (
    <section>
      <SectionTitle
        title="Quiz"
        meta={quizzes.length ? `${formatCount(quizzes.length)} ${quizzes.length === 1 ? 'question' : 'questions'} · answers shown` : undefined}
      />
      {quizzes.length === 0 ? (
        <p className="py-6 text-sm text-muted">This course has no quiz. Students complete it by finishing every material.</p>
      ) : (
        <ol className="divide-y divide-line">
          {quizzes.map((question, i) => {
            const options = Array.isArray(question.options) ? question.options : [];
            const valid = isValidAnswer(question);
            return (
              <li key={question._id ?? i} className="flex items-start gap-3 py-4">
                <span className="w-6 shrink-0 pt-0.5 font-mono text-[11px] tabular-nums text-muted">Q{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[15px] font-medium leading-snug text-ink">
                    {question.question?.trim() || 'Untitled question'}
                  </p>
                  {!valid && (
                    <Badge tone="warning" className="mt-2">
                      No valid correct answer
                    </Badge>
                  )}
                  <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                    {options.map((option, j) => {
                      const correct = valid && j === question.correctAnswer;
                      return (
                        <li
                          key={j}
                          className={cn(
                            'flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm',
                            correct ? 'border-success/30 bg-success-soft text-success' : 'border-line bg-card text-ink-2',
                          )}
                        >
                          <span className="mt-px font-mono text-[11px]">{String.fromCharCode(65 + j)}</span>
                          <span className="min-w-0 flex-1 break-words">{option}</span>
                          {correct && (
                            <span className="eyebrow mt-px inline-flex shrink-0 items-center gap-1 text-[10px]">
                              <CheckIcon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
                              Correct
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function StatusPicker({
  course,
  busy,
  onChangeStatus,
}: {
  course: AdminCourse;
  busy?: BusyKind;
  onChangeStatus: (course: AdminCourse, to: CourseStatus) => void;
}) {
  const [next, setNext] = useState<CourseStatus>(course.status);
  const id = useId();
  const unchanged = next === course.status;

  return (
    <section className="rounded-2xl border border-line bg-paper/60 p-4 sm:p-5">
      <h3 className="text-lg font-semibold tracking-tight text-ink">Set status</h3>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        Admins can move a course to any status. Only approved courses are visible in the public catalog.
      </p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <label htmlFor={id} className="sr-only">
          New status
        </label>
        <div className="sm:w-80">
          <Select
            id={id}
            value={next}
            disabled={Boolean(busy)}
            onChange={(e) => {
              if (isCourseStatus(e.target.value)) setNext(e.target.value);
            }}
          >
            {COURSE_STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_OPTION_LABEL[status]}
                {status === course.status ? ' (current)' : ''}
              </option>
            ))}
          </Select>
        </div>
        <Button
          onClick={() => onChangeStatus(course, next)}
          disabled={unchanged || Boolean(busy)}
          loading={!unchanged && busy === next}
        >
          Apply
        </Button>
      </div>
    </section>
  );
}
