import Link from 'next/link';
import { CourseThumb } from '@/app/components/CourseThumb';
import { LevelBadge, ProgressBar } from '@/app/components/ui';
import { cn } from '@/app/lib/cn';
import { CourseAction, lessonsLabel } from './course';
import type { EnrolledCourse } from './types';

/** Hairline list row used by the "list" layout on My courses. */
export function CourseRow({ course, index }: { course: EnrolledCourse; index: number }) {
  return (
    <li
      className={cn(
        'group relative flex flex-col gap-4 px-4 py-4 transition-colors sm:px-5 xl:flex-row xl:items-center xl:gap-6',
        course.available ? 'hover:bg-paper-2/60' : 'opacity-75',
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <span className="hidden w-6 shrink-0 font-mono text-[11px] tabular-nums text-faint xl:block">
          {String(index).padStart(2, '0')}
        </span>
        <CourseThumb
          src={course.thumbnail}
          title={course.title}
          category={course.category}
          size="sm"
          decorative
          className="h-16 w-24 shrink-0 rounded-lg"
        />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-[22px] leading-[1.05] text-ink">
            {/* Unpublished courses 404 for students, so only link the ones they can open */}
            {course.available ? (
              <Link
                href={`/courses/${course._id}`}
                className="line-clamp-2 outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ink"
              >
                {course.title}
              </Link>
            ) : (
              <span className="line-clamp-2">{course.title}</span>
            )}
          </h3>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
            <span className="truncate">{course.instructor.name}</span>
            {course.category && (
              <>
                <span aria-hidden>·</span>
                <span>{course.category}</span>
              </>
            )}
            <LevelBadge level={course.level} className="ml-1" />
          </p>
        </div>
      </div>

      <div className="flex items-center gap-4 xl:w-[340px] xl:shrink-0">
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-muted">
            <span className="truncate">{course.completed ? 'Completed' : lessonsLabel(course)}</span>
            <span className="text-ink-2">{course.progress}%</span>
          </div>
          <ProgressBar value={course.progress} size="sm" label={`${course.title} progress`} />
        </div>
        <div className="relative z-10 shrink-0">
          <CourseAction course={course} />
        </div>
      </div>
    </li>
  );
}
