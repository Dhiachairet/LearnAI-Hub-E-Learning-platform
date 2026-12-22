import { ArrowRightIcon, BookOpenIcon } from '@heroicons/react/24/outline';
import { CourseCard } from '../CourseCard';
import { ButtonLink, DisplayHeading, EmptyState, Eyebrow, Reveal, RevealGroup, RevealItem } from '../ui';
import { plural, type LandingCourse } from './data';

function metaFor(course: LandingCourse) {
  const lessons = plural(course.lessonCount, 'lesson');
  return course.learners ? `${lessons} · ${course.learners} enrolled` : lessons;
}

export function FeaturedCourses({ courses }: { courses: LandingCourse[] }) {
  return (
    <section aria-labelledby="featured-title">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="border-t border-line py-20 sm:py-32">
          <div className="flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
            <Reveal className="max-w-2xl">
              <Eyebrow index={3}>Featured courses</Eyebrow>
              <DisplayHeading className="mt-6 text-ink">
                <span id="featured-title">
                  Worth your <em>evenings</em>.
                </span>
              </DisplayHeading>
              <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-muted">
                Every course is reviewed by our team before it goes live, and the AI tutor comes along for every
                lesson.
              </p>
            </Reveal>
            {courses.length > 0 && (
              <Reveal delay={0.1} className="hidden shrink-0 sm:block">
                <ButtonLink
                  href="/courses"
                  variant="outline"
                  trailing={<ArrowRightIcon className="h-4 w-4" strokeWidth={1.8} />}
                >
                  View all courses
                </ButtonLink>
              </Reveal>
            )}
          </div>

          {courses.length === 0 ? (
            <Reveal className="mt-14">
              <EmptyState
                icon={BookOpenIcon}
                title="New courses are on the way"
                description="Our instructors are preparing the first lessons. Create an account now and you'll be ready on day one."
                action={
                  <ButtonLink href="/auth/signup" variant="primary">
                    Create an account
                  </ButtonLink>
                }
              />
            </Reveal>
          ) : (
            <>
              <RevealGroup className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {courses.map((course, i) => (
                  <RevealItem key={course._id} className="h-full">
                    <CourseCard course={course} index={i + 1} meta={metaFor(course)} />
                  </RevealItem>
                ))}
              </RevealGroup>
              <ButtonLink
                href="/courses"
                variant="outline"
                className="mt-8 w-full sm:hidden"
                trailing={<ArrowRightIcon className="h-4 w-4" strokeWidth={1.8} />}
              >
                View all courses
              </ButtonLink>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
