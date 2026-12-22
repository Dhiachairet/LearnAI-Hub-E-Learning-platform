import Link from 'next/link';
import { ArrowRightIcon } from '@heroicons/react/24/outline';
import { plural, type LandingCourse } from './data';
import { fadeDelay } from './fade';

/** Editorial "index" of the newest courses, shown on the night hero. */
export function CourseIndex({ courses, total }: { courses: LandingCourse[]; total?: number }) {
  return (
    <div className="rounded-2xl border border-night-line bg-night-2/80 backdrop-blur-sm">
      <div className="flex items-center justify-between gap-4 border-b border-night-line px-5 py-4 sm:px-6">
        <p className="eyebrow text-bone-muted">Index — New in the catalogue</p>
        {courses.length > 0 && (
          <p className="eyebrow tabular-nums text-bone-muted">
            <span className="text-bone">{String(courses.length).padStart(2, '0')}</span>
            {typeof total === 'number' && total > courses.length && <> / {String(total).padStart(2, '0')}</>}
          </p>
        )}
      </div>

      {courses.length === 0 ? (
        <div className="px-5 py-10 sm:px-6">
          <p className="font-display text-[30px] leading-[1.05] text-bone">
            The first courses are <em className="italic">being written</em>.
          </p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-bone-muted">
            New courses appear here as soon as they pass review. Create an account to be ready for day one.
          </p>
        </div>
      ) : (
        <ol>
          {courses.map((course, i) => (
            <li
              key={course._id}
              style={fadeDelay(380 + i * 70)}
              className="animate-fade-up border-b border-night-line last:border-b-0"
            >
              <Link
                href={`/courses/${course._id}`}
                className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 px-5 py-4 transition-colors duration-300 hover:bg-night-3/70 sm:gap-5 sm:px-6 sm:py-5"
              >
                <span className="eyebrow self-start pt-2 tabular-nums text-bone-muted">
                  № {String(i + 1).padStart(2, '0')}
                </span>
                <span className="min-w-0 transition-transform duration-500 ease-out group-hover:translate-x-1">
                  <span className="line-clamp-2 font-display text-[26px] leading-[1.04] text-bone sm:text-[30px]">
                    {course.title}
                  </span>
                  <span className="eyebrow mt-1.5 block truncate text-bone-muted">
                    {course.category} · {plural(course.lessonCount, 'lesson')}
                  </span>
                </span>
                <span
                  aria-hidden
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-night-line text-bone transition-colors duration-300 group-hover:border-brand group-hover:bg-brand group-hover:text-brand-fg"
                >
                  <ArrowRightIcon
                    className="h-4 w-4 -rotate-45 transition-transform duration-500 ease-out group-hover:rotate-0"
                    strokeWidth={1.8}
                  />
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}

      <Link
        href="/courses"
        className="group flex items-center justify-between gap-4 rounded-b-2xl border-t border-night-line px-5 py-4 text-sm text-bone-muted transition-colors hover:text-bone sm:px-6"
      >
        <span>{typeof total === 'number' && total > 0 ? `Browse all ${plural(total, 'course')}` : 'Browse the catalogue'}</span>
        <ArrowRightIcon className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" strokeWidth={1.8} />
      </Link>
    </div>
  );
}
