import type { ComponentType, SVGProps } from 'react';
import { DocumentTextIcon, LinkIcon, PhotoIcon, PlayCircleIcon } from '@heroicons/react/24/outline';
import type { ButtonVariant } from '@/app/components/ui';

export const COURSES_API = '/dashboard/admin/api/courses';
export const PAGE_SIZE = 12;

export const COURSE_STATUSES = ['pending', 'approved', 'rejected', 'reported', 'draft'] as const;
export type CourseStatus = (typeof COURSE_STATUSES)[number];
export type StatusFilter = 'all' | CourseStatus;
/** What a course row is currently doing: a status change in flight, or a delete. */
export type BusyKind = CourseStatus | 'delete';

export const STATUS_LABEL: Record<CourseStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  reported: 'Reported',
  draft: 'Draft',
};

/** Longer labels for the "change status" picker in the review modal. */
export const STATUS_OPTION_LABEL: Record<CourseStatus, string> = {
  pending: 'Pending review',
  approved: 'Approved — live in the catalog',
  rejected: 'Rejected',
  reported: 'Reported — hidden from the catalog',
  draft: 'Draft — back with the instructor',
};

export interface CourseInstructor {
  _id: string;
  name?: string;
  email?: string;
}

export interface CourseMaterial {
  _id?: string;
  type?: string;
  url?: string;
  title?: string;
  description?: string;
}

export interface QuizQuestion {
  _id?: string;
  question?: string;
  options?: string[];
  correctAnswer?: number;
}

export interface AdminCourse {
  _id: string;
  title: string;
  description?: string;
  /** Populated instructor; null when the user was deleted. */
  instructor?: CourseInstructor | string | null;
  category?: string;
  level?: string;
  status: CourseStatus;
  thumbnail?: string | null;
  materials?: CourseMaterial[];
  quizzes?: QuizQuestion[];
  studentsCount?: number;
  studentsEnrolled?: number;
  students?: unknown[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CourseStats {
  totalCourses: number;
  draftCourses: number;
  pendingCourses: number;
  approvedCourses: number;
  rejectedCourses: number;
  reportedCourses: number;
  totalEnrollments: number;
}

export interface CoursesResponse {
  courses?: AdminCourse[];
  stats?: Partial<CourseStats> | null;
  instructors?: CourseInstructor[];
  error?: string;
  message?: string;
}

export function isCourseStatus(value: unknown): value is CourseStatus {
  return typeof value === 'string' && (COURSE_STATUSES as readonly string[]).includes(value);
}

export function parseStatusFilter(value: string | null): StatusFilter {
  return isCourseStatus(value) ? value : 'all';
}

export function statusLabel(status: string) {
  return isCourseStatus(status) ? STATUS_LABEL[status] : status.charAt(0).toUpperCase() + status.slice(1);
}

/** Null-safe view of the populated instructor. */
export function instructorOf(course: AdminCourse): { id: string; name: string; email?: string } | null {
  const instructor = course.instructor;
  if (!instructor || typeof instructor !== 'object') return null;
  return {
    id: String(instructor._id ?? ''),
    name: instructor.name?.trim() || instructor.email || 'Unnamed instructor',
    email: instructor.email,
  };
}

export const DELETED_INSTRUCTOR = 'Deleted instructor';
export const NO_INSTRUCTOR_FILTER = '__none__';

export function instructorName(course: AdminCourse) {
  return instructorOf(course)?.name ?? DELETED_INSTRUCTOR;
}

/** Enrolled students: the API's studentsCount, falling back to the students array. */
export function studentsOf(course: AdminCourse): number {
  const value =
    course.studentsCount ?? (Array.isArray(course.students) ? course.students.length : undefined) ?? course.studentsEnrolled;
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

/** "12-question quiz" / "No quiz" — the at-a-glance quiz summary for rows and tiles. */
export function quizSummary(course: AdminCourse) {
  const count = Array.isArray(course.quizzes) ? course.quizzes.length : 0;
  return count ? `${formatCount(count)}-question quiz` : 'No quiz';
}

export function materialCount(course: AdminCourse) {
  return Array.isArray(course.materials) ? course.materials.length : 0;
}

export function plural(count: number, one: string, many = `${one}s`) {
  return `${formatCount(count)} ${count === 1 ? one : many}`;
}

export function formatCount(value: number) {
  return value.toLocaleString('en-US');
}

/** Short date, or an empty string when the value is missing or invalid. */
export function formatDate(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

/** Joins metadata bits with a middle dot, skipping empty ones. */
export function joinMeta(...parts: (string | null | undefined | false)[]) {
  return parts.filter(Boolean).join(' · ');
}

export function levelLabel(level?: string) {
  if (!level) return null;
  return level.charAt(0).toUpperCase() + level.slice(1).toLowerCase();
}

export function matchesQuery(course: AdminCourse, query: string) {
  if (!query) return true;
  const instructor = instructorOf(course);
  return [course.title, course.description, course.category, instructor?.name, instructor?.email].some(
    (field) => typeof field === 'string' && field.toLowerCase().includes(query),
  );
}

export function matchesInstructor(course: AdminCourse, filter: string) {
  if (filter === 'all') return true;
  const instructor = instructorOf(course);
  if (filter === NO_INSTRUCTOR_FILTER) return !instructor;
  return instructor?.id === filter;
}

/**
 * Stats computed from the loaded list, so they stay in step with optimistic
 * status changes and deletes (the API returns every course). The API's
 * enrollment total is only used when the rows carry no per-course count.
 */
export function deriveStats(courses: AdminCourse[], apiStats?: Partial<CourseStats> | null): CourseStats {
  const count = (status: CourseStatus) => courses.filter((course) => course.status === status).length;
  const hasCounts = courses.some(
    (course) => typeof course.studentsCount === 'number' || Array.isArray(course.students) || typeof course.studentsEnrolled === 'number',
  );
  const apiEnrollments = apiStats?.totalEnrollments;
  return {
    totalCourses: courses.length,
    draftCourses: count('draft'),
    pendingCourses: count('pending'),
    approvedCourses: count('approved'),
    rejectedCourses: count('rejected'),
    reportedCourses: count('reported'),
    totalEnrollments:
      !hasCounts && typeof apiEnrollments === 'number' && Number.isFinite(apiEnrollments)
        ? apiEnrollments
        : courses.reduce((sum, course) => sum + studentsOf(course), 0),
  };
}

/** Reads `{ error, message }` from an API error body. */
export function readError(body: unknown, fallback: string) {
  if (body && typeof body === 'object') {
    const { error, message } = body as { error?: unknown; message?: unknown };
    if (typeof error === 'string' && error.trim()) return error;
    if (typeof message === 'string' && message.trim()) return message;
  }
  return fallback;
}

/**
 * Only http(s) and same-site paths are rendered as links: material URLs come
 * from instructors and are opened from an admin session.
 */
export function safeHref(url?: string | null): string | null {
  if (!url || typeof url !== 'string') return null;
  const value = url.trim();
  if (!value) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
    } catch {
      return null;
    }
  }
  if (value.startsWith('//')) return `https:${value}`;
  return value.startsWith('/') ? value : `/${value}`;
}

/** Short, readable label for a URL: the file name, or the host for web links. */
export function urlLabel(url?: string | null) {
  if (!url) return '';
  try {
    const parsed = new URL(url, 'https://local.invalid');
    const file = decodeURIComponent(parsed.pathname.split('/').filter(Boolean).pop() ?? '');
    if (parsed.hostname !== 'local.invalid' && (!file || /youtu/i.test(parsed.hostname))) return parsed.hostname.replace(/^www\./, '');
    return file || url;
  } catch {
    return url;
  }
}

export function materialMeta(type?: string): { label: string; Icon: ComponentType<SVGProps<SVGSVGElement>> } {
  switch (type) {
    case 'pdf':
      return { label: 'PDF', Icon: DocumentTextIcon };
    case 'image':
      return { label: 'Image', Icon: PhotoIcon };
    case 'youtube':
      return { label: 'Video', Icon: PlayCircleIcon };
    default:
      return { label: 'Link', Icon: LinkIcon };
  }
}

export function isValidAnswer(question: QuizQuestion) {
  const options = Array.isArray(question.options) ? question.options : [];
  return (
    typeof question.correctAnswer === 'number' &&
    Number.isInteger(question.correctAnswer) &&
    question.correctAnswer >= 0 &&
    question.correctAnswer < options.length
  );
}

export type StatusAction = {
  to: CourseStatus;
  label: string;
  /** The positive, "go" action for this status — shown louder. */
  primary?: boolean;
};

/** Contextual moderation actions per status. Any other change is available in the review modal. */
export const STATUS_ACTIONS: Record<CourseStatus, StatusAction[]> = {
  pending: [
    { to: 'approved', label: 'Approve', primary: true },
    { to: 'rejected', label: 'Reject' },
  ],
  approved: [{ to: 'pending', label: 'Unpublish' }],
  rejected: [{ to: 'approved', label: 'Re-approve' }],
  reported: [
    { to: 'approved', label: 'Re-approve' },
    { to: 'rejected', label: 'Reject' },
  ],
  draft: [],
};

export function rowActionVariant(action: StatusAction): ButtonVariant {
  return action.primary ? 'primary' : 'outline';
}

export function statusChangeMessage(title: string, from: CourseStatus, to: CourseStatus) {
  const name = `“${title}”`;
  switch (to) {
    case 'approved':
      return from === 'pending' || from === 'draft'
        ? `${name} is approved and now live in the catalog.`
        : `${name} is re-approved and live in the catalog again.`;
    case 'rejected':
      return `${name} was rejected. It stays hidden from the catalog.`;
    case 'pending':
      return from === 'approved'
        ? `${name} is unpublished and back in the review queue.`
        : `${name} moved to pending review.`;
    case 'reported':
      return `${name} is marked as reported and hidden from the catalog.`;
    case 'draft':
      return `${name} moved back to draft.`;
  }
}

/** Page numbers to show, with gaps: 1 … 4 5 6 … 12 */
export function pageWindow(current: number, total: number): (number | 'gap')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, current - 1, current, current + 1]);
  if (current <= 3) [2, 3, 4].forEach((p) => pages.add(p));
  if (current >= total - 2) [total - 1, total - 2, total - 3].forEach((p) => pages.add(p));
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | 'gap')[] = [];
  sorted.forEach((page, i) => {
    if (i > 0 && page - sorted[i - 1] > 1) out.push('gap');
    out.push(page);
  });
  return out;
}
