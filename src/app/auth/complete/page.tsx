'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeftIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import { ButtonLink, Logo, PageLoader } from '../../components/ui';
import { dashboardPathFor, getSessionUser, setToken } from '../../lib/session';
import { consumeNext, takeHashToken } from '../signin/_components/auth-client';

/**
 * Landing page after Google sign-in. The callback redirects here with the
 * session token in the URL fragment (never sent to the server or logs).
 */
export default function AuthCompletePage() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    // Runs once: the fragment is consumed on the first pass.
    if (started.current) return;
    started.current = true;
    const token = takeHashToken();
    if (!token) {
      setFailed(true);
      return;
    }
    setToken(token);
    const user = getSessionUser();
    if (!user) {
      setFailed(true);
      return;
    }
    if (!user.role || user.needsRoleSelection) {
      router.replace('/auth/select-role');
      return;
    }
    router.replace(consumeNext() ?? dashboardPathFor(user.role));
  }, [router]);

  if (!failed) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-paper">
        <PageLoader label="Signing you in" />
      </div>
    );
  }

  return (
    <div className="grain relative flex min-h-dvh flex-col bg-paper px-5 sm:px-8">
      <div aria-hidden className="dot-grid pointer-events-none absolute inset-0 -z-10 opacity-60 [mask-image:radial-gradient(ellipse_at_center,#000_10%,transparent_70%)]" />
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between py-6">
        <Logo />
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center pb-24">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-warning-soft text-warning">
          <ExclamationTriangleIcon className="h-6 w-6" strokeWidth={1.6} />
        </span>
        <p className="eyebrow mt-8 text-muted">Sign-in incomplete</p>
        <h1 className="mt-4 font-display text-[44px] leading-[0.95] tracking-[-0.02em] text-ink sm:text-[52px] [&_em]:italic">
          That link didn’t <em>quite</em> work.
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-muted">
          We couldn’t finish signing you in. The link may have expired or already been used. Please sign in again.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/auth/signin" size="lg">
            Back to sign in
          </ButtonLink>
          <ButtonLink href="/" variant="ghost" size="lg" leading={<ArrowLeftIcon className="h-4 w-4" strokeWidth={1.8} />}>
            Home
          </ButtonLink>
        </div>
      </main>
    </div>
  );
}
