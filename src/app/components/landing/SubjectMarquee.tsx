import { Asterisk, Marquee } from '../ui';
import { plural, type LandingSubject } from './data';

const FALLBACK: LandingSubject[] = ['Programming', 'Data science', 'Design', 'Business', 'Marketing', 'Languages'].map(
  (name) => ({ name, count: 0 }),
);

/** Lime band with the catalogue's real subjects scrolling past. */
export function SubjectMarquee({ subjects }: { subjects: LandingSubject[] }) {
  const base = subjects.length > 0 ? subjects : FALLBACK;
  // Each half of the marquee must be wider than the viewport, so repeat short lists.
  const repeat = Math.max(1, Math.ceil(10 / base.length));
  const items = Array.from({ length: repeat }, () => base).flat();

  return (
    <section aria-label="Subjects in the catalogue" className="relative overflow-hidden border-y border-ink/10 bg-brand text-brand-fg">
      <Marquee duration={Math.max(30, items.length * 5)} fade={false} className="py-5 sm:py-7">
        {items.map((subject, i) => (
          <span
            key={`${subject.name}-${i}`}
            aria-hidden={i >= base.length || undefined}
            className="flex items-center gap-7 pr-7 sm:gap-10 sm:pr-10"
          >
            <span className="flex items-start gap-1.5">
              <span className="font-display text-[34px] italic leading-none tracking-[-0.01em] sm:text-[48px]">
                {subject.name}
              </span>
              {subject.count > 0 && (
                <>
                  <span aria-hidden className="font-mono text-[11px] tabular-nums text-ink/70">
                    {String(subject.count).padStart(2, '0')}
                  </span>
                  <span className="sr-only">, {plural(subject.count, 'course')}</span>
                </>
              )}
            </span>
            <Asterisk className="h-5 w-5 sm:h-6 sm:w-6" />
          </span>
        ))}
      </Marquee>
    </section>
  );
}
