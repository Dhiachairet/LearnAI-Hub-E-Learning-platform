import { ArrowRightIcon } from '@heroicons/react/24/outline';
import { Badge, ButtonLink, DisplayHeading, Eyebrow, Reveal, RevealGroup, RevealItem, type BadgeTone } from '../ui';

const stages: { status: string; tone: BadgeTone; title: string; body: string }[] = [
  {
    status: 'Draft',
    tone: 'outline',
    title: 'Build it',
    body: 'Upload PDFs and images, add YouTube videos, then write the quiz.',
  },
  {
    status: 'In review',
    tone: 'warning',
    title: 'Submit it',
    body: 'Send it for review when it’s ready. An admin checks every course.',
  },
  {
    status: 'Live',
    tone: 'success',
    title: 'Publish it',
    body: 'Approved courses join the catalogue with the AI tutor built in.',
  },
  {
    status: 'Dashboard',
    tone: 'brand',
    title: 'Watch it grow',
    body: 'Follow your students and courses from the instructor dashboard.',
  },
];

export function InstructorsBand() {
  return (
    <section aria-labelledby="teach-title" className="mx-auto max-w-7xl px-5 pb-24 sm:px-8 sm:pb-32">
      <div className="grain relative overflow-hidden rounded-2xl bg-paper-2 px-5 py-12 sm:px-12 sm:py-16 lg:px-16 lg:py-20">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-16">
          <Reveal className="lg:col-span-6">
            <Eyebrow tone="ink">For instructors</Eyebrow>
            <DisplayHeading className="mt-6 text-ink">
              <span id="teach-title">
                Teach what you know. We&rsquo;ll bring the <em>tutor</em>.
              </span>
            </DisplayHeading>
            <p className="mt-6 max-w-md text-[15px] leading-relaxed text-ink-2">
              Turn your notes, slides and recordings into a course with a quiz and a certificate. Every learner gets
              an AI tutor that already knows your course outline.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              <ButtonLink
                href="/auth/signup"
                size="lg"
                trailing={<ArrowRightIcon className="h-4 w-4" strokeWidth={1.8} />}
              >
                Start teaching
              </ButtonLink>
              <p className="text-sm text-muted sm:ml-2">Pick “Instructor” as your role after signing up.</p>
            </div>
          </Reveal>

          <RevealGroup
            as="ol"
            className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card lg:col-span-6"
          >
            {stages.map((stage, i) => (
              <RevealItem
                as="li"
                key={stage.title}
                className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 px-5 py-5 sm:grid-cols-[2.5rem_minmax(0,1fr)_auto] sm:items-center sm:px-6"
              >
                <span className="eyebrow tabular-nums text-muted">{String(i + 1).padStart(2, '0')}</span>
                <div className="min-w-0">
                  <h3 className="font-display text-[26px] leading-none text-ink">{stage.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{stage.body}</p>
                </div>
                <Badge tone={stage.tone} dot mono className="col-start-2 mt-3 justify-self-start sm:col-start-auto sm:mt-0">
                  {stage.status}
                </Badge>
              </RevealItem>
            ))}
          </RevealGroup>
        </div>
      </div>
    </section>
  );
}
