'use client';

import { useEffect, useRef, useState } from 'react';
import { authFetch } from '../../lib/session';
import { getTutorFocus, TUTOR_FOCUS_EVENT, type TutorFocus } from './events';

export type TutorContext = {
  courseId: string;
  /** null while the course is loading (or if it can't be shown) */
  courseTitle: string | null;
  loading: boolean;
  materialId: string | null;
  materialTitle: string | null;
};

type CourseInfo = { title: string; materials: { id: string; title: string }[] } | null;

/** Course id from routes like /courses/<id>, /courses/<id>/learn, /dashboard/student/course/<id>. */
export function courseIdFromPath(pathname: string | null): string | null {
  const match = pathname?.match(/(?:^|\/)courses?\/([a-f\d]{24})(?=\/|$)/i);
  return match ? match[1] : null;
}

async function fetchCourse(courseId: string): Promise<CourseInfo> {
  const res = await authFetch(`/auth/api/courses/${courseId}`);
  if (!res.ok) return null;
  const data = await res.json();
  const course = data?.success ? data.course : null;
  if (!course || typeof course.title !== 'string') return null;
  const materials: { _id?: unknown; title?: unknown }[] = Array.isArray(course.materials) ? course.materials : [];
  return {
    title: course.title,
    materials: materials
      .filter((m) => m && m._id && typeof m.title === 'string')
      .map((m) => ({ id: String(m._id), title: m.title as string })),
  };
}

/**
 * What the student is looking at: the course from the URL (fetched lazily,
 * only while `enabled`) plus the material a page announced via setTutorFocus.
 * Fetched courses are cached per account (`viewerId`), since owners and admins
 * can see courses other users can't.
 */
export function useCourseContext(pathname: string | null, enabled: boolean, viewerId: string | null): TutorContext | null {
  const courseId = courseIdFromPath(pathname);
  const [courses, setCourses] = useState<Record<string, CourseInfo | 'loading'>>({});
  const [focus, setFocus] = useState<TutorFocus | null>(() => getTutorFocus());
  const requested = useRef(new Set<string>());
  const cacheKey = courseId ? `${viewerId ?? ''}:${courseId}` : null;

  useEffect(() => {
    const onFocus = (e: Event) => setFocus((e as CustomEvent<TutorFocus | null>).detail ?? null);
    window.addEventListener(TUTOR_FOCUS_EVENT, onFocus);
    setFocus(getTutorFocus());
    return () => window.removeEventListener(TUTOR_FOCUS_EVENT, onFocus);
  }, []);

  useEffect(() => {
    if (!enabled || !courseId || !cacheKey || requested.current.has(cacheKey)) return;
    requested.current.add(cacheKey);
    setCourses((prev) => ({ ...prev, [cacheKey]: 'loading' }));
    fetchCourse(courseId)
      .then((info) => setCourses((prev) => ({ ...prev, [cacheKey]: info })))
      .catch(() => {
        // Network hiccup: forget the attempt so the next open retries.
        requested.current.delete(cacheKey);
        setCourses((prev) => ({ ...prev, [cacheKey]: null }));
      });
  }, [enabled, courseId, cacheKey]);

  if (!courseId || !cacheKey) return null;

  const cached = courses[cacheKey];
  const info = cached === 'loading' || cached === undefined ? null : cached;
  const activeFocus = focus && focus.courseId === courseId ? focus : null;
  const materialId = activeFocus?.materialId ?? null;
  const materialTitle =
    activeFocus?.materialTitle ?? (materialId ? info?.materials.find((m) => m.id === materialId)?.title ?? null : null);

  return {
    courseId,
    courseTitle: info?.title ?? null,
    loading: cached === 'loading' || (enabled && cached === undefined),
    materialId,
    materialTitle,
  };
}
