import { randomUUID } from 'crypto';
import { isValidObjectId, type Types } from 'mongoose';
import Certificate from '../model/Certificate';
import Course from '../model/Course';
import QuizAttempt from '../model/QuizAttempt';
import User from '../model/User';

// Server-only rules for the learning flow: progress, course completion and
// certificate issuing. Route handlers call these directly (no HTTP self-calls).

/** Share of correct answers needed to pass a course quiz. */
export const PASS_RATIO = 0.7;

export function passMark(totalQuestions: number) {
  return Math.ceil(totalQuestions * PASS_RATIO);
}

type Id = Types.ObjectId | string;

/** The parts of a course document the progress rules need. */
export interface CourseShape {
  _id?: Id;
  title?: string;
  level?: string;
  category?: string;
  instructor?: Id | null;
  materials?: { _id: Id }[];
  quizzes?: unknown[];
}

/** A hydrated Enrollment document (the model is untyped, so keep this loose). */
export interface EnrollmentDoc {
  _id: Id;
  student: Id;
  course: Id;
  enrolledAt?: Date;
  progress: number;
  completed: boolean;
  completedAt?: Date | null;
  lastAccessed?: Date;
  completedMaterials: { materialId: string; completedAt?: Date }[];
  quizPassed?: boolean;
  quizScore?: number;
  save: () => Promise<unknown>;
}

export function courseHasQuiz(course: CourseShape) {
  return (course.quizzes?.length ?? 0) > 0;
}

/** Counts only completed materials that still exist in the course. */
export function materialProgress(course: CourseShape, completed: { materialId: string }[] = []) {
  const ids = (course.materials ?? []).map((m) => String(m._id));
  const doneIds = new Set(completed.map((m) => String(m.materialId)));
  const done = ids.filter((id) => doneIds.has(id)).length;
  return { done, total: ids.length, allDone: done >= ids.length };
}

/** Newest `completedAt` among completed materials that still exist in the course. */
function lastCompletion(course: CourseShape, completed: EnrollmentDoc['completedMaterials'] = []) {
  const ids = new Set((course.materials ?? []).map((m) => String(m._id)));
  let last: Date | null = null;
  for (const m of completed) {
    if (!m.completedAt || !ids.has(String(m.materialId))) continue;
    const date = new Date(m.completedAt);
    if (!Number.isNaN(date.getTime()) && (!last || date > last)) last = date;
  }
  return last;
}

/**
 * Recomputes progress from the course's current materials (the quiz counts as
 * one extra step) and completes no-quiz courses once every material is done.
 * Mutates the enrollment; the caller saves it when `changed` is true.
 */
export function applyProgress(enrollment: EnrollmentDoc, course: CourseShape) {
  const { done, total, allDone } = materialProgress(course, enrollment.completedMaterials);
  const hasQuiz = courseHasQuiz(course);
  let changed = false;
  let justCompleted = false;

  if (!enrollment.completed && !hasQuiz && total > 0 && allDone) {
    enrollment.completed = true;
    // The date the last current lesson was finished: older no-quiz enrollments
    // are completed here retroactively and must not get today's date.
    enrollment.completedAt = lastCompletion(course, enrollment.completedMaterials) ?? new Date();
    justCompleted = true;
    changed = true;
  }

  const steps = total + (hasQuiz ? 1 : 0);
  const doneSteps = done + (hasQuiz && enrollment.quizPassed ? 1 : 0);
  const progress = enrollment.completed ? 100 : steps > 0 ? Math.round((doneSteps / steps) * 100) : 0;
  if (enrollment.progress !== progress) {
    enrollment.progress = progress;
    changed = true;
  }

  return { changed, justCompleted, done, total, allDone };
}

/**
 * Older records could end up `completed` with `quizPassed: false` (a later
 * failed attempt used to overwrite it). Restores the pass from the student's
 * attempts. Returns true when the enrollment was modified.
 */
export async function restoreQuizPass(enrollment: EnrollmentDoc, course: CourseShape) {
  if (!courseHasQuiz(course) || enrollment.quizPassed) return false;
  const best = await QuizAttempt.findOne({
    studentId: enrollment.student,
    courseId: enrollment.course,
    passed: true,
  })
    .sort({ score: -1, completedAt: 1 })
    .select('score completedAt')
    .lean<{ score: number; completedAt?: Date } | null>();
  if (!best) return false;
  enrollment.quizPassed = true;
  enrollment.quizScore = best.score;
  if (!enrollment.completed) {
    enrollment.completed = true;
    enrollment.completedAt = best.completedAt ?? new Date();
  }
  return true;
}

export function serializeEnrollment(enrollment: EnrollmentDoc) {
  return {
    _id: String(enrollment._id),
    course: String(enrollment.course),
    enrolledAt: enrollment.enrolledAt ?? null,
    progress: enrollment.progress ?? 0,
    completed: Boolean(enrollment.completed),
    completedAt: enrollment.completedAt ?? null,
    lastAccessed: enrollment.lastAccessed ?? null,
    completedMaterials: (enrollment.completedMaterials ?? []).map((m) => ({
      materialId: String(m.materialId),
      completedAt: m.completedAt ?? null,
    })),
    quizPassed: Boolean(enrollment.quizPassed),
    quizScore: enrollment.quizScore ?? 0,
  };
}

// ── Certificates ─────────────────────────────────────────────────────────────

interface CertificateRecord {
  _id: Id;
  certificateId: string;
  studentId: Id;
  courseId: Id | { _id: Id; title?: string; thumbnail?: string } | null;
  enrollmentId: Id;
  studentName: string;
  courseName: string;
  instructorName: string;
  issueDate: Date;
  completionDate: Date;
  metadata?: { level?: string; category?: string; quizScore?: number; quizTotal?: number };
}

export interface CertificateDTO {
  _id: string;
  certificateId: string;
  enrollmentId: string;
  courseId: string | null;
  course: { _id: string; title: string; thumbnail?: string } | null;
  studentName: string;
  courseName: string;
  instructorName: string;
  issueDate: string;
  completionDate: string;
  metadata: { level?: string; category?: string; quizScore?: number; quizTotal?: number };
}

function toIso(value: Date | string | undefined | null) {
  const date = value ? new Date(value) : new Date();
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

/** Plain JSON for clients. Handles a `courseId` populate that came back null. */
export function serializeCertificate(cert: CertificateRecord): CertificateDTO {
  const ref = cert.courseId;
  const populated = ref && typeof ref === 'object' && 'title' in ref ? ref : null;
  const courseId = populated ? String(populated._id) : ref && !populated ? String(ref) : null;
  return {
    _id: String(cert._id),
    certificateId: cert.certificateId,
    enrollmentId: String(cert.enrollmentId),
    courseId,
    course: populated
      ? { _id: String(populated._id), title: populated.title ?? cert.courseName, thumbnail: populated.thumbnail }
      : null,
    studentName: cert.studentName,
    courseName: cert.courseName,
    instructorName: cert.instructorName,
    issueDate: toIso(cert.issueDate),
    completionDate: toIso(cert.completionDate),
    metadata: cert.metadata ?? {},
  };
}

function newCertificateId() {
  const year = new Date().getFullYear();
  return `CERT-${year}-${randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase()}`;
}

function isDuplicateKey(error: unknown): error is { code: number; keyPattern?: Record<string, unknown> } {
  return typeof error === 'object' && error !== null && (error as { code?: number }).code === 11000;
}

/**
 * Issues the certificate for a completed enrollment, or returns the one that
 * already exists. Call it after `enrollment.save()` so it reads the final
 * completion date and quiz score. Returns null when the enrollment is not
 * eligible: not completed, quiz not passed, or the course no longer exists.
 */
export async function createCertificate(enrollment: EnrollmentDoc): Promise<CertificateDTO | null> {
  if (!enrollment.completed) return null;

  const existing = await Certificate.findOne({ enrollmentId: enrollment._id }).lean<CertificateRecord | null>();
  if (existing) return serializeCertificate(existing);

  const course = await Course.findById(enrollment.course)
    .select('title level category instructor quizzes._id')
    .lean<CourseShape | null>();
  if (!course) return null;
  const hasQuiz = courseHasQuiz(course);
  if (hasQuiz && !enrollment.quizPassed) return null;

  const instructorId = course.instructor && isValidObjectId(course.instructor) ? course.instructor : null;
  const [student, instructor] = await Promise.all([
    User.findById(enrollment.student).select('name').lean<{ name?: string } | null>(),
    instructorId ? User.findById(instructorId).select('name').lean<{ name?: string } | null>() : null,
  ]);

  const base = {
    studentId: enrollment.student,
    courseId: enrollment.course,
    enrollmentId: enrollment._id,
    studentName: student?.name?.trim() || 'LearnAI Hub student',
    courseName: course.title || 'LearnAI Hub course',
    instructorName: instructor?.name?.trim() || 'LearnAI Hub',
    issueDate: new Date(),
    completionDate: enrollment.completedAt ?? new Date(),
    metadata: {
      level: course.level,
      category: course.category,
      ...(hasQuiz ? { quizScore: enrollment.quizScore ?? 0, quizTotal: course.quizzes?.length ?? 0 } : {}),
    },
  };

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const created = await Certificate.create({ ...base, certificateId: newCertificateId() });
      return serializeCertificate(created.toObject() as CertificateRecord);
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
      // Another request issued it first (unique enrollmentId) — return that one.
      const winner = await Certificate.findOne({ enrollmentId: enrollment._id }).lean<CertificateRecord | null>();
      if (winner) return serializeCertificate(winner);
      // Otherwise the random certificateId collided; try a new one.
    }
  }
  return null;
}

/** Certificates owned by one user, newest first, optionally filtered. */
export async function findUserCertificates(
  userId: string,
  filter: { courseId?: string; enrollmentId?: string } = {},
): Promise<CertificateDTO[]> {
  const query: Record<string, string> = { studentId: userId };
  if (filter.courseId) query.courseId = filter.courseId;
  if (filter.enrollmentId) query.enrollmentId = filter.enrollmentId;
  const certificates = await Certificate.find(query)
    .sort({ issueDate: -1 })
    .populate('courseId', 'title thumbnail')
    .lean<CertificateRecord[]>();
  return certificates.map(serializeCertificate);
}
