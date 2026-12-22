'use client';

import { useState } from 'react';
import { ArrowRightIcon, CheckBadgeIcon } from '@heroicons/react/24/outline';
import CertificateViewer, { type CertificateData } from '@/app/components/Certificate';
import type { CourseCardData } from '@/app/components/CourseCard';
import { Avatar, Badge, Button, ButtonLink, Modal, Notice } from '@/app/components/ui';
import { authFetch, logout } from '@/app/lib/session';
import { plural, relativeTime, shortDate } from './format';
import type { EnrolledCourse } from './types';

export function toCardData(course: EnrolledCourse): CourseCardData {
  return {
    _id: course._id,
    title: course.title,
    description: course.description,
    category: course.category,
    level: course.level,
    thumbnail: course.thumbnail,
    instructorName: course.instructor.name,
    lessonCount: course.totalLessons,
  };
}

/**
 * Mono meta line: lesson progress and the last activity (enrolling, finishing
 * a lesson or taking the quiz; merely opening a course doesn't count).
 */
export function courseMeta(course: EnrolledCourse) {
  if (course.completed) {
    const when = shortDate(course.completedAt);
    return when ? `Completed ${when}` : 'Completed';
  }
  const lessons =
    course.totalLessons > 0 ? `${course.completedLessons}/${plural(course.totalLessons, 'lesson')}` : 'No lessons yet';
  const active = relativeTime(course.lastAccessed);
  return active ? `${lessons} · Active ${active}` : lessons;
}

export function lessonsLabel(course: EnrolledCourse) {
  if (course.totalLessons === 0) return 'No lessons yet';
  return `${course.completedLessons} of ${plural(course.totalLessons, 'lesson')}`;
}

const CERTIFICATE_ERROR = "We couldn't load your certificate. Please try again.";

/**
 * "View certificate" for a completed course that is no longer published. The
 * course page is closed to students then, so the certificate opens right here.
 */
function CertificateButton({ courseId }: { courseId: string }) {
  const [certificate, setCertificate] = useState<CertificateData | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const show = async () => {
    if (certificate) {
      setOpen(true);
      return;
    }
    setLoading(true);
    try {
      const res = await authFetch(`/auth/api/certificate?courseId=${encodeURIComponent(courseId)}`, {
        cache: 'no-store',
      });
      if (res.status === 401) {
        logout(`/auth/signin?next=${encodeURIComponent(window.location.pathname)}`);
        return;
      }
      const body = await res.json().catch(() => null);
      if (res.ok && body?.certificate) {
        setCertificate(body.certificate as CertificateData);
        setOpen(true);
      } else if (res.ok) {
        setError('No certificate has been issued for this course.');
      } else {
        setError(body?.message || body?.error || CERTIFICATE_ERROR);
      }
    } catch {
      setError(CERTIFICATE_ERROR);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        loading={loading}
        onClick={show}
        title="This course isn't published right now, but your certificate is still yours"
        leading={<CheckBadgeIcon className="h-4 w-4" strokeWidth={1.7} />}
      >
        View certificate
      </Button>
      {certificate && (
        <CertificateViewer open={open} certificate={certificate} onClose={() => setOpen(false)} />
      )}
      <Modal open={Boolean(error)} onClose={() => setError(null)} size="sm" title="Certificate unavailable">
        <Notice tone="warning">{error}</Notice>
      </Modal>
    </>
  );
}

/** The one action for a course: continue, start, or view the certificate. */
export function CourseAction({ course }: { course: EnrolledCourse }) {
  // Unpublished courses 404 for students, but a completed one keeps its certificate.
  if (course.completed && !course.available) return <CertificateButton courseId={course._id} />;
  if (!course.available) {
    return (
      <Badge tone="warning" dot title="This course isn't published right now, so it can't be opened">
        Unavailable
      </Badge>
    );
  }
  const href = `/courses/${course._id}`;
  if (course.completed) {
    return (
      <ButtonLink
        href={href}
        variant="outline"
        size="sm"
        leading={<CheckBadgeIcon className="h-4 w-4" strokeWidth={1.7} />}
      >
        View certificate
      </ButtonLink>
    );
  }
  return (
    <ButtonLink
      href={href}
      variant="primary"
      size="sm"
      trailing={<ArrowRightIcon className="h-3.5 w-3.5" strokeWidth={1.8} />}
    >
      {course.progress > 0 ? 'Continue' : 'Start'}
    </ButtonLink>
  );
}

/** CourseCard footer: instructor on the left, the course action on the right. */
export function CourseCardFooter({ course }: { course: EnrolledCourse }) {
  return (
    <>
      <span className="flex min-w-0 flex-1 items-center gap-2 text-sm text-ink-2">
        <Avatar name={course.instructor.name} size="xs" tone="paper" />
        <span className="truncate">{course.instructor.name}</span>
      </span>
      <span className="shrink-0">
        <CourseAction course={course} />
      </span>
    </>
  );
}
