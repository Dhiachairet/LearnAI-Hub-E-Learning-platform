import { ArrowUpIcon } from '@heroicons/react/24/outline';
import { DisplayHeading, Eyebrow, LogoMark, Reveal, RevealGroup, RevealItem } from '../ui';

const points = [
  {
    title: 'Knows where you are',
    body: 'Open it from a course and it already has the summary and the list of lessons. No copy-pasting.',
  },
  {
    title: 'Explains it your way',
    body: 'Ask for a simpler version, an example or an analogy. It never tires of the same question.',
  },
  {
    title: 'Keeps the thread',
    body: 'Your conversations are saved to your account, so you can pick a question up where you left it.',
  },
];

export function TutorSection() {
  return (
    <section id="ai-tutor" aria-labelledby="tutor-title" className="scroll-mt-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="grid gap-14 border-t border-line py-20 sm:py-32 lg:grid-cols-12 lg:items-center lg:gap-16">
          <div className="lg:col-span-5">
            <Reveal>
              <Eyebrow index={2}>AI tutor</Eyebrow>
              <DisplayHeading className="mt-6 text-ink">
                <span id="tutor-title">
                  A tutor that has <em>read</em> the syllabus.
                </span>
              </DisplayHeading>
              <p className="mt-6 max-w-md text-[15px] leading-relaxed text-muted">
                The tutor sits in the corner of the screen wherever you study. Ask it anything about what you&rsquo;re
                studying and it answers in plain words, at whatever hour you happen to be stuck.
              </p>
            </Reveal>

            <RevealGroup as="ol" className="mt-10 border-t border-line">
              {points.map((point, i) => (
                <RevealItem
                  as="li"
                  key={point.title}
                  className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 border-b border-line py-5"
                >
                  <span className="eyebrow pt-1 tabular-nums text-muted">{String(i + 1).padStart(2, '0')}</span>
                  <div>
                    <h3 className="text-[15px] font-semibold tracking-tight text-ink">{point.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{point.body}</p>
                  </div>
                </RevealItem>
              ))}
            </RevealGroup>
          </div>

          <Reveal delay={0.1} y={24} className="lg:col-span-7">
            <TutorIllustration />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/** Static drawing of the tutor panel. Purely illustrative, not a real conversation log. */
function TutorIllustration() {
  return (
    <figure>
      <div className="dot-grid relative overflow-hidden rounded-2xl border border-line bg-paper-2 px-3 py-8 sm:px-10 sm:py-14">
        <span className="eyebrow absolute left-4 top-4 hidden text-faint sm:block">Fig. 1</span>
        <span className="eyebrow absolute right-4 top-4 hidden text-faint sm:block">Course page — tutor open</span>

        <div
          aria-hidden
          className="on-night relative mx-auto max-w-[540px] overflow-hidden rounded-2xl border border-night-line bg-night text-bone shadow-[0_40px_80px_-36px_rgb(20_42_79/0.6)]"
        >
          <div className="flex items-center justify-between gap-3 border-b border-night-line px-4 py-3">
            <div className="flex items-center gap-2.5">
              <LogoMark className="h-6 w-6" />
              <span className="text-sm font-medium">AI tutor</span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-night-line bg-night-2 px-2.5 py-1 text-[11px] text-bone">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-on-night" />
              Java · Lesson 3
            </span>
          </div>

          <div className="space-y-5 px-4 py-6 sm:px-5">
            <div className="ml-auto max-w-[85%] sm:max-w-[78%]">
              <p className="eyebrow mb-1.5 text-right text-bone-muted">You</p>
              <p className="rounded-2xl rounded-br-md bg-night-3 px-4 py-3 text-[14px] leading-relaxed">
                When should I use an interface instead of an abstract class?
              </p>
            </div>

            <div className="sm:max-w-[90%]">
              <p className="eyebrow mb-1.5 text-brand-on-night">Tutor</p>
              <div className="space-y-3 rounded-2xl rounded-bl-md border border-night-line bg-night-2 px-4 py-3.5 text-[14px] leading-relaxed text-bone/90">
                <p>
                  Think of an interface as a <em className="font-display text-[17px] italic text-bone">promise</em>{' '}
                  and an abstract class as a{' '}
                  <em className="whitespace-nowrap font-display text-[17px] italic text-bone">half-built house</em>.
                </p>
                <p>
                  Reach for an interface when unrelated classes share a behaviour. Pick an abstract class when they also
                  share code or fields:
                </p>
                <pre className="scrollbar-none overflow-x-auto rounded-xl border border-night-line bg-night px-3.5 py-3 font-mono text-[11.5px] leading-[1.7] text-bone-muted">
                  <code>
                    <span className="text-brand-on-night">interface</span> Drawable {'{'} void draw(); {'}'}
                    {'\n'}
                    <span className="text-brand-on-night">abstract class</span> Shape {'{'}
                    {'\n'}
                    {'  '}String colour; <span className="text-bone-muted/60">{'// shared'}</span>
                    {'\n'}
                    {'}'}
                  </code>
                </pre>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {['Give me an example', 'Explain it more simply'].map((label) => (
                <span key={label} className="rounded-full border border-night-line px-3 py-1.5 text-xs text-bone-muted">
                  {label}
                </span>
              ))}
            </div>
          </div>

          <div className="border-t border-night-line p-3">
            <div className="flex items-center justify-between gap-3 rounded-full border border-night-line bg-night-2 py-1.5 pl-4 pr-1.5">
              <span className="truncate text-sm text-bone-muted">Ask about this lesson…</span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-brand-fg">
                <ArrowUpIcon className="h-4 w-4" strokeWidth={2} />
              </span>
            </div>
          </div>
        </div>
      </div>
      <figcaption className="eyebrow mt-3 text-muted">
        Illustration — the tutor panel, opened from a Java course
      </figcaption>
    </figure>
  );
}
