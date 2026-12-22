'use client';

import { Button, ButtonLink, Logo } from './components/ui';

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="dot-grid flex min-h-dvh flex-col items-center justify-center px-5 py-16 text-center">
      <Logo />
      <p className="eyebrow mt-12 text-muted">Something went wrong</p>
      <h1 className="mt-5 font-display text-5xl leading-[0.95] text-ink sm:text-7xl">
        We dropped the <em className="italic">chalk</em>.
      </h1>
      <p className="mt-6 max-w-md text-[15px] leading-relaxed text-muted">
        This page couldn&apos;t load just now. It&apos;s usually temporary, so try again in a moment.
      </p>
      <div className="mt-9 flex flex-wrap justify-center gap-2">
        <Button onClick={reset}>Try again</Button>
        <ButtonLink href="/" variant="outline">
          Back home
        </ButtonLink>
      </div>
    </main>
  );
}
