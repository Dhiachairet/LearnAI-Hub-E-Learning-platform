'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { authFetch, useSession } from '@/app/lib/session';
import type {
  CertificateData,
  CourseAccess,
  CourseDetail,
  Enrollment,
  QuizAttemptSummary,
  QuizSubmission,
} from './types';

type CourseStatus = 'loading' | 'ready' | 'not-found' | 'error';
/** `none`: the viewer isn't a student, so there's nothing to check. */
export type EnrollStatus = 'none' | 'checking' | 'enrolled' | 'not-enrolled' | 'error';

type ApiBody = Record<string, unknown> & { message?: string; error?: string };

async function readBody(res: Response): Promise<ApiBody | null> {
  try {
    return (await res.json()) as ApiBody;
  } catch {
    return null;
  }
}

function messageFrom(res: Response, body: ApiBody | null, fallback: string) {
  if (res.status === 401) return 'Your session has expired. Sign in again to continue.';
  return body?.message || body?.error || fallback;
}

const NO_ACCESS: CourseAccess = { enrolled: false, owner: false, admin: false };

/**
 * Loads a course for the course page and exposes the learning-flow actions
 * (enrol, mark a material done, submit the quiz, fetch the certificate).
 */
export function useCourseLearning(courseId: string) {
  const { user, ready } = useSession();
  const isStudent = user?.role === 'student' && !user.needsRoleSelection;
  const userId = user?.id ?? null;

  const [courseStatus, setCourseStatus] = useState<CourseStatus>('loading');
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [access, setAccess] = useState<CourseAccess>(NO_ACCESS);
  const [enrollStatus, setEnrollStatus] = useState<EnrollStatus>('checking');
  const [checkError, setCheckError] = useState<'session' | 'network' | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [attempts, setAttempts] = useState<QuizAttemptSummary[]>([]);
  const [certificate, setCertificate] = useState<CertificateData | null>(null);

  const [enrolling, setEnrolling] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [certificateLoading, setCertificateLoading] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);

  const requestRef = useRef(0);
  const submittingRef = useRef(false);

  // authFetch drops a token the server rejects (401), which turns the viewer
  // into a guest and reloads the page. Remember why, so the overview can say
  // "Your session has expired" instead of a bare "Sign in to enrol".
  const send = useCallback(async (input: string, init?: RequestInit) => {
    const res = await authFetch(input, init);
    if (res.status === 401) setSessionExpired(true);
    return res;
  }, []);

  /** `silent` keeps the current view on screen while refreshing. */
  const load = useCallback(async (options: { silent?: boolean } = {}) => {
    if (!courseId) {
      setCourseStatus('not-found');
      return;
    }
    const request = ++requestRef.current;
    if (!options.silent) {
      setCourseStatus('loading');
      setEnrollStatus(isStudent ? 'checking' : 'none');
    }
    setCheckError(null);

    const [courseResult, checkResult] = await Promise.allSettled([
      send(`/auth/api/courses/${encodeURIComponent(courseId)}`, { cache: 'no-store' }),
      isStudent
        ? send(`/auth/api/enroll/check?courseId=${encodeURIComponent(courseId)}`, { cache: 'no-store' })
        : Promise.resolve(null),
    ]);
    if (request !== requestRef.current) return;

    if (courseResult.status === 'rejected') {
      setCourseStatus('error');
      return;
    }
    const courseRes = courseResult.value;
    const courseBody = await readBody(courseRes);
    if (request !== requestRef.current) return;
    if (courseRes.status === 404) {
      setCourseStatus('not-found');
      return;
    }
    if (!courseRes.ok || !courseBody?.course) {
      setCourseStatus('error');
      return;
    }
    setCourse(courseBody.course as CourseDetail);
    setAccess((courseBody.access as CourseAccess) ?? NO_ACCESS);
    setCourseStatus('ready');

    if (!isStudent) {
      setEnrollment(null);
      setAttempts([]);
      setCertificate(null);
      return;
    }

    const checkRes = checkResult.status === 'fulfilled' ? checkResult.value : null;
    const checkBody = checkRes ? await readBody(checkRes) : null;
    if (request !== requestRef.current) return;
    if (!checkRes || !checkRes.ok || !checkBody || typeof checkBody.isEnrolled !== 'boolean') {
      // Don't guess: an enrolled student must never be shown "Enrol" by mistake.
      setCheckError(checkRes?.status === 401 ? 'session' : 'network');
      setEnrollStatus('error');
      return;
    }
    setSessionExpired(false);
    setEnrollment((checkBody.enrollment as Enrollment | null) ?? null);
    setAttempts((checkBody.quizAttempts as QuizAttemptSummary[]) ?? []);
    setCertificate((checkBody.certificate as CertificateData | null) ?? null);
    setEnrollStatus(checkBody.isEnrolled ? 'enrolled' : 'not-enrolled');
  }, [courseId, isStudent, send]);

  useEffect(() => {
    if (!ready) return;
    void load();
    // Reload when the signed-in user changes (login, logout, role change).
  }, [ready, load, userId]);

  const enroll = useCallback(async () => {
    if (enrolling) return false;
    setEnrolling(true);
    setEnrollError(null);
    try {
      const res = await send('/auth/api/enroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseId }),
      });
      const body = await readBody(res);
      // 409 = already enrolled (e.g. in another tab): just reload.
      if (!res.ok && res.status !== 409) {
        setEnrollError(messageFrom(res, body, "We couldn't enrol you. Please try again."));
        return false;
      }
      await load({ silent: true });
      return true;
    } catch {
      setEnrollError('Network error — check your connection and try again.');
      return false;
    } finally {
      setEnrolling(false);
    }
  }, [courseId, enrolling, load, send]);

  /** Returns `{ courseCompleted }` on success or `{ error }`. */
  const completeMaterial = useCallback(
    async (materialId: string): Promise<{ courseCompleted?: boolean; error?: string }> => {
      if (completingId) return {};
      setCompletingId(materialId);
      try {
        const res = await send('/auth/api/enroll/complete-material', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ courseId, enrollmentId: enrollment?._id, materialId }),
        });
        const body = await readBody(res);
        if (!res.ok || !body?.enrollment) {
          return { error: messageFrom(res, body, "We couldn't save your progress. Please try again.") };
        }
        setEnrollment(body.enrollment as Enrollment);
        if (body.certificate) setCertificate(body.certificate as CertificateData);
        return { courseCompleted: Boolean(body.courseCompleted) };
      } catch {
        return { error: 'Network error — your progress was not saved.' };
      } finally {
        setCompletingId(null);
      }
    },
    [completingId, courseId, enrollment?._id, send],
  );

  /** Grades on the server. Returns the submission or `{ error }`. */
  const submitQuiz = useCallback(
    async (answers: number[]): Promise<QuizSubmission | { error: string }> => {
      if (submittingRef.current) return { error: 'Already submitting…' };
      submittingRef.current = true;
      setSubmittingQuiz(true);
      try {
        const res = await send('/auth/api/quiz/attempt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ courseId, answers }),
        });
        const body = await readBody(res);
        if (!res.ok || !body?.attempt || !Array.isArray(body.results)) {
          return { error: messageFrom(res, body, "We couldn't submit your answers. Please try again.") };
        }
        const submission = body as unknown as QuizSubmission;
        setEnrollment(submission.enrollment);
        setAttempts((prev) => [submission.attempt, ...prev]);
        if (submission.certificate) setCertificate(submission.certificate);
        return submission;
      } catch {
        return { error: 'Network error — your answers were not submitted.' };
      } finally {
        submittingRef.current = false;
        setSubmittingQuiz(false);
      }
    },
    [courseId, send],
  );

  /** Loads (or issues, if missing) the student's certificate for this course. */
  const fetchCertificate = useCallback(async (): Promise<CertificateData | { error: string }> => {
    if (certificate) return certificate;
    setCertificateLoading(true);
    try {
      const res = await send(`/auth/api/certificate?courseId=${encodeURIComponent(courseId)}`, { cache: 'no-store' });
      const body = await readBody(res);
      if (res.ok && body?.certificate) {
        setCertificate(body.certificate as CertificateData);
        return body.certificate as CertificateData;
      }
      if (!res.ok) return { error: messageFrom(res, body, "We couldn't load your certificate.") };

      const created = await send('/auth/api/certificate/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(enrollment?._id ? { enrollmentId: enrollment._id } : { courseId }),
      });
      const createdBody = await readBody(created);
      if (created.ok && createdBody?.certificate) {
        setCertificate(createdBody.certificate as CertificateData);
        return createdBody.certificate as CertificateData;
      }
      return { error: messageFrom(created, createdBody, "We couldn't issue your certificate yet.") };
    } catch {
      return { error: 'Network error — please try again.' };
    } finally {
      setCertificateLoading(false);
    }
  }, [certificate, courseId, enrollment?._id, send]);

  return {
    sessionReady: ready,
    user,
    isStudent,
    courseStatus,
    course,
    access,
    enrollStatus,
    /**
     * `session`: the server rejected the stored token on this page (the
     * student is signed out and must sign in again). `network`: the
     * enrolment check failed (only while `enrollStatus` is `error`).
     */
    checkError: sessionExpired ? ('session' as const) : checkError,
    enrollment,
    attempts,
    certificate,
    enrolling,
    enrollError,
    completingId,
    submittingQuiz,
    certificateLoading,
    reload: () => load(),
    enroll,
    completeMaterial,
    submitQuiz,
    fetchCertificate,
  };
}

export type CourseLearning = ReturnType<typeof useCourseLearning>;
