'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { authFetch, dashboardPathFor, getSessionUser, logout, type SessionUser } from '@/app/lib/session';
import type { StudentData, StudentStats } from './types';

const EMPTY_STATS: StudentStats = {
  totalCourses: 0,
  inProgressCourses: 0,
  notStartedCourses: 0,
  completedCourses: 0,
  averageProgress: 0,
  lessonsCompleted: 0,
};

const FALLBACK_ERROR = 'We could not load your courses. Please try again.';

/** Sign out and come back to this page after signing in again. */
function signOutAndReturn() {
  logout(`/auth/signin?next=${encodeURIComponent(window.location.pathname)}`);
}

/**
 * Session check + data for the student area. Sends users without a student
 * session elsewhere, and signs out on a 401 from the API.
 */
export function useStudentData() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [data, setData] = useState<StudentData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/dashboard/student/api/courses', { cache: 'no-store' });
      if (res.status === 401) {
        signOutAndReturn();
        return;
      }
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.success) {
        throw new Error(body?.error || body?.message || FALLBACK_ERROR);
      }
      setData({
        enrolledCourses: Array.isArray(body.enrolledCourses) ? body.enrolledCourses : [],
        stats: { ...EMPTY_STATS, ...body.stats },
        recentActivity: Array.isArray(body.recentActivity) ? body.recentActivity : [],
      });
      setLoading(false);
    } catch (err) {
      // fetch() rejects with a TypeError when the network is down.
      setError(err instanceof TypeError || !(err instanceof Error) ? FALLBACK_ERROR : err.message);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const session = getSessionUser();
    if (!session) {
      signOutAndReturn();
      return;
    }
    if (session.needsRoleSelection) {
      router.replace('/auth/select-role');
      return;
    }
    if (session.role !== 'student') {
      router.replace(dashboardPathFor(session.role));
      return;
    }
    setUser(session);
    void load();
  }, [load, router]);

  return { user, data, error, loading, reload: load };
}
