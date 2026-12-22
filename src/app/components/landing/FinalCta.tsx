import { ArrowRightIcon } from '@heroicons/react/24/outline';
import { Asterisk, ButtonLink, Eyebrow, Reveal } from '../ui';

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="on-night relative overflow-hidden border-b border-night-line bg-night text-bone">
      <div
        aria-hidden
        className="dot-grid-night pointer-events-none absolute inset-0 [mask-image:radial-gradient(90%_90%_at_85%_50%,#000_20%,transparent_70%)]"
      />
      <Asterisk
        className="pointer-events-none absolute -right-20 top-1/2 hidden h-[28rem] w-[28rem] -translate-y-1/2 animate-spin text-brand-on-night [animation-duration:60s] [stroke-width:0.75] lg:block"
      />

      <div className="relative mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
        <Reveal className="max-w-4xl">
          <Eyebrow tone="brand">Ready when you are</Eyebrow>
          <h2
            id="cta-title"
            className="mt-7 font-display text-[clamp(3rem,9vw,7.5rem)] leading-[0.92] tracking-[-0.025em]"
          >
            Start with one lesson <em className="italic text-brand-on-night">tonight</em>.
          </h2>
          <p className="mt-7 max-w-lg text-[17px] leading-relaxed text-bone-muted">
            It&rsquo;s free to join. Pick a course, open the first lesson and ask the tutor anything along the way.
          </p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center">
            <ButtonLink
              href="/auth/signup"
              variant="accent"
              size="lg"
              trailing={<ArrowRightIcon className="h-4 w-4" strokeWidth={1.8} />}
            >
              Create your free account
            </ButtonLink>
            <ButtonLink href="/courses" variant="night-outline" size="lg">
              Browse courses
            </ButtonLink>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
