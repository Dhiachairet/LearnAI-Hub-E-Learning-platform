import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';
import { Logo } from '../../../components/ui';
import { cn } from '../../../lib/cn';

const POINTS = [
  { label: 'Courses', text: 'Lessons, readings and quizzes from working instructors.' },
  { label: 'AI tutor', text: 'Ask about the lesson you’re on. It already has the context.' },
  { label: 'Certificates', text: 'Pass the final quiz and earn a certificate in your name.' },
];

/**
 * Split-screen frame for the auth pages: a night panel with the brand
 * statement on the left (a compact band on mobile) and a paper form column.
 */
export function AuthShell({
  statement,
  kicker = 'Learn with an AI tutor beside you',
  topRight,
  width = 'sm',
  children,
}: {
  /** Serif statement; wrap one word in <em> for the italic brand accent. */
  statement: ReactNode;
  kicker?: string;
  topRight?: ReactNode;
  width?: 'sm' | 'md';
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-paper lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]">
      {/* Night panel — desktop */}
      <aside className="on-night grain-night relative hidden overflow-hidden bg-night text-bone lg:flex lg:min-h-dvh lg:flex-col lg:justify-between lg:gap-16 lg:px-12 lg:py-10 xl:px-16 xl:py-12">
        <div
          aria-hidden
          className="dot-grid-night pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_80%_70%_at_20%_45%,#000_10%,transparent_80%)]"
        />
        <div className="relative flex items-center justify-between gap-6">
          <Logo tone="night" />
          <p className="eyebrow flex items-center gap-2 text-bone-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-on-night" aria-hidden />
            Open for enrolment
          </p>
        </div>

        <div className="relative max-w-[34rem]">
          <p className="eyebrow text-bone-muted">{kicker}</p>
          <p className="mt-7 font-display text-[64px] leading-[0.92] tracking-[-0.02em] text-bone [text-wrap:balance] xl:text-[84px] [&_em]:italic [&_em]:text-brand-on-night">
            {statement}
          </p>
        </div>

        <ol className="relative max-w-[36rem] border-t border-night-line">
          {POINTS.map((point, i) => (
            <li
              key={point.label}
              className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-baseline gap-5 border-b border-night-line py-4"
            >
              <span className="eyebrow text-brand-on-night">
                {String(i + 1).padStart(2, '0')} <span className="text-bone-muted">— {point.label}</span>
              </span>
              <span className="text-sm leading-relaxed text-bone/80 [text-wrap:pretty]">{point.text}</span>
            </li>
          ))}
        </ol>
      </aside>

      {/* Night band — mobile */}
      <header className="on-night relative overflow-hidden bg-night px-5 pb-9 pt-5 text-bone sm:px-8 lg:hidden">
        <div aria-hidden className="dot-grid-night pointer-events-none absolute inset-0 opacity-70" />
        <div className="relative flex items-center justify-between gap-4">
          <Logo tone="night" />
          <Link
            href="/"
            className="eyebrow inline-flex items-center gap-1.5 text-bone-muted transition-colors hover:text-bone"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" strokeWidth={1.8} />
            Home
          </Link>
        </div>
        <p className="relative mt-10 max-w-md font-display text-[40px] leading-[0.95] tracking-[-0.02em] [text-wrap:balance] sm:text-5xl [&_em]:italic [&_em]:text-brand-on-night">
          {statement}
        </p>
      </header>

      {/* Form column */}
      <main className="flex flex-1 flex-col px-5 sm:px-8 lg:min-h-dvh lg:px-12 xl:px-16">
        <div className="hidden items-center justify-between gap-4 pt-10 lg:flex">
          <Link
            href="/"
            className="eyebrow inline-flex items-center gap-2 text-muted transition-colors hover:text-ink"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" strokeWidth={1.8} />
            Back to home
          </Link>
          {topRight}
        </div>

        <div
          className={cn(
            'mx-auto flex w-full flex-1 flex-col justify-center py-10 sm:py-14 lg:py-16',
            width === 'sm' ? 'max-w-sm' : 'max-w-md',
          )}
        >
          <div className="animate-fade-up">{children}</div>
        </div>

        <p className="eyebrow pb-8 text-center text-faint lg:text-left" suppressHydrationWarning>
          © {new Date().getFullYear()} LearnAI Hub
        </p>
      </main>
    </div>
  );
}

/** Eyebrow + serif title + description at the top of an auth form. */
export function AuthHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: ReactNode;
  title: ReactNode;
  description?: ReactNode;
}) {
  return (
    <div>
      <p className="eyebrow text-muted">{eyebrow}</p>
      <h1 className="mt-4 font-display text-[44px] leading-[0.95] tracking-[-0.02em] text-ink sm:text-[52px] [&_em]:italic">
        {title}
      </h1>
      {description && <p className="mt-4 text-[15px] leading-relaxed text-muted">{description}</p>}
    </div>
  );
}

export function OrDivider() {
  return (
    <div className="flex items-center gap-4" role="separator" aria-label="or">
      <span className="h-px flex-1 bg-line" />
      <span className="eyebrow text-faint">or</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}
