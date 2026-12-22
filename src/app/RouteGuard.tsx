'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { PageLoader } from './components/ui';
import { clearToken, dashboardPathFor, useSession, type SessionUser } from './lib/session';
import { safeNext } from './auth/signin/_components/auth-client';

const ROLE_AREAS = [
  { prefix: '/dashboard/student', role: 'student' },
  { prefix: '/dashboard/instructor', role: 'instructor' },
  { prefix: '/dashboard/admin', role: 'admin' },
  { prefix: '/admin', role: 'admin' },
] as const;

const AUTH_ENTRY_PAGES = ['/auth/signin', '/auth/signup'];

function within(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function isProtected(pathname: string) {
  return within(pathname, '/dashboard') || within(pathname, '/admin');
}

function isExpired(user: SessionUser) {
  return Boolean(user.exp && Date.now() >= user.exp * 1000);
}

type Decision = 'allow' | 'signin' | 'select-role' | 'own-dashboard' | 'after-signin';

function decide(pathname: string, user: SessionUser | null): Decision {
  const live = user && !isExpired(user) ? user : null;
  const hasRole = Boolean(live?.role) && !live?.needsRoleSelection;

  if (isProtected(pathname)) {
    if (!live) return 'signin';
    if (!hasRole) return 'select-role';
    const area = ROLE_AREAS.find((a) => within(pathname, a.prefix));
    return area && area.role === live.role ? 'allow' : 'own-dashboard';
  }

  // Signed-in users don't need the sign-in / sign-up forms.
  if (AUTH_ENTRY_PAGES.includes(pathname) && hasRole) return 'after-signin';

  return 'allow';
}

/**
 * Client-side access check. Public pages render immediately; /dashboard/*
 * shows a loader until the stored session has been read, then requires a
 * live (unexpired) token with the matching role. API routes still verify
 * tokens on the server — this only keeps the UI from showing the wrong page.
 */
export default function RouteGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const { user, ready } = useSession();

  const decision: Decision | null = ready ? decide(pathname, user) : null;

  useEffect(() => {
    if (!decision || decision === 'allow') return;
    const search = window.location.search;

    if (decision === 'signin') {
      if (user && isExpired(user)) clearToken();
      router.replace(`/auth/signin?next=${encodeURIComponent(pathname + search)}`);
    } else if (decision === 'select-role') {
      router.replace('/auth/select-role');
    } else if (decision === 'own-dashboard') {
      router.replace(dashboardPathFor(user?.role));
    } else {
      const next = safeNext(new URLSearchParams(search).get('next'));
      router.replace(next ?? dashboardPathFor(user?.role));
    }
  }, [decision, pathname, router, user]);

  const waiting = isProtected(pathname) ? decision !== 'allow' : decision !== null && decision !== 'allow';
  if (waiting) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-paper">
        <PageLoader label={decision === 'after-signin' ? 'Opening your dashboard' : 'Checking your session'} />
      </div>
    );
  }

  return <>{children}</>;
}
