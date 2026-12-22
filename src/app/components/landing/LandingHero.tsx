import { ArrowRightIcon } from '@heroicons/react/24/outline';
import { ButtonLink, Reveal, StatStrip, type StatItem } from '../ui';
import { CourseIndex } from './CourseIndex';
import { formatCount, type LandingCourse, type LandingStats } from './data';
import { fadeDelay } from './fade';

export function LandingHero({ latest, stats }: { latest: LandingCourse[]; stats: LandingStats | null }) {
  const statItems: StatItem[] | null =
    stats && stats.courses > 0
      ? [
          { label: 'Learners', value: formatCount(stats.learners), hint: 'signed up to study' },
          { label: 'Courses', value: formatCount(stats.courses), hint: 'reviewed and live' },
          { label: 'Lessons', value: formatCount(stats.lessons), hint: 'readings, videos and images' },
          { label: 'Instructors', value: formatCount(stats.instructors), hint: 'teaching right now' },
        ]
      : null;

  return (
    <section aria-labelledby="hero-title" className="on-night grain-night relative overflow-hidden bg-night text-bone">
      <div
        aria-hidden
        className="dot-grid-night pointer-events-none absolute inset-0 [mask-image:radial-gradient(110%_75%_at_75%_0%,#000_25%,transparent_72%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 mx-auto hidden h-full max-w-7xl border-x border-night-line/60 lg:block"
      />

      <div className="relative mx-auto max-w-7xl px-5 pb-14 pt-32 sm:px-8 sm:pb-20 sm:pt-40 lg:pt-44">
        <div className="grid gap-14 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-end lg:gap-16">
          <div>
            <p className="eyebrow flex animate-fade-up flex-wrap items-center gap-x-3 gap-y-2 text-bone-muted">
              <span className="inline-flex items-center gap-2 text-brand-on-night">
                <span aria-hidden className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-on-night opacity-60" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-brand-on-night" />
                </span>
                Now enrolling
              </span>
              <span aria-hidden className="hidden h-px w-6 bg-night-line sm:block" />
              <span>Courses · Quizzes · Certificates · AI tutor</span>
            </p>

            <h1
              id="hero-title"
              style={fadeDelay(80)}
              className="mt-8 animate-fade-up font-display text-[clamp(3.4rem,10.5vw,7rem)] leading-[0.92] tracking-[-0.025em] text-bone"
            >
              Ask the questions you&rsquo;d never ask in <em className="italic text-brand-on-night">class</em>.
            </h1>

            <p
              style={fadeDelay(180)}
              className="mt-8 max-w-[30rem] animate-fade-up text-[17px] leading-relaxed text-bone-muted"
            >
              Expert-led courses with readings, videos and quizzes, and an AI tutor that already knows which course
              you&rsquo;re on.
            </p>

            <div style={fadeDelay(260)} className="mt-10 flex animate-fade-up flex-col gap-3 sm:flex-row sm:items-center">
              <ButtonLink
                href="/auth/signup"
                variant="accent"
                size="lg"
                trailing={<ArrowRightIcon className="h-4 w-4" strokeWidth={1.8} />}
              >
                Start learning free
              </ButtonLink>
              <ButtonLink href="/courses" variant="night-outline" size="lg">
                Browse courses
              </ButtonLink>
            </div>
          </div>

          <div style={fadeDelay(300)} className="animate-fade-up">
            <CourseIndex courses={latest} total={stats?.courses} />
          </div>
        </div>

        {statItems && (
          <Reveal delay={0.1} className="mt-16 sm:mt-24">
            <StatStrip items={statItems} tone="night" className="bg-night-2/70" />
          </Reveal>
        )}
      </div>
    </section>
  );
}
