'use client';

import { AcademicCapIcon, BookOpenIcon, ClockIcon } from '@heroicons/react/24/outline';
import { ButtonLink } from '../ui';

const perks = [
  { icon: BookOpenIcon, text: 'Lessons explained in plain words, with examples' },
  { icon: AcademicCapIcon, text: 'Practice questions before the real quiz' },
  { icon: ClockIcon, text: 'Conversations saved so you can pick them up later' },
];

/** Shown instead of the chat for visitors (no API calls are made). */
export function SignedOut({ next, needsRole }: { next: string; needsRole: boolean }) {
  const query = `?next=${encodeURIComponent(next)}`;

  return (
    <div className="scrollbar-thin flex flex-1 flex-col justify-between gap-8 overflow-y-auto px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-8">
      <div>
        <p className="eyebrow text-muted">{needsRole ? 'One more step' : 'Your study companion'}</p>
        <h3 className="mt-3 font-display text-[38px] leading-[0.98] text-ink">
          {needsRole ? (
            <>
              Choose a role to <em>begin</em>
            </>
          ) : (
            <>
              Stuck on a lesson? <em>Ask.</em>
            </>
          )}
        </h3>
        <p className="mt-4 text-[15px] leading-relaxed text-muted">
          {needsRole
            ? 'Finish setting up your account and the tutor will be ready for your questions.'
            : 'Sign in to chat with a tutor that knows which course you are studying.'}
        </p>

        {!needsRole && (
          <ul className="mt-7 divide-y divide-line border-y border-line">
            {perks.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3.5 py-3 text-[14px] text-ink-2">
                <Icon className="h-[18px] w-[18px] shrink-0 text-muted" strokeWidth={1.6} />
                {text}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-2.5">
        {needsRole ? (
          <ButtonLink href="/auth/select-role" size="lg" className="w-full">
            Choose your role
          </ButtonLink>
        ) : (
          <>
            <ButtonLink href={`/auth/signin${query}`} size="lg" className="w-full">
              Sign in to ask
            </ButtonLink>
            <ButtonLink href={`/auth/signup${query}`} variant="outline" size="lg" className="w-full">
              Create an account
            </ButtonLink>
          </>
        )}
      </div>
    </div>
  );
}
