// Types, constants and small helpers shared by the instructor course manager.

export type CourseStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'reported';
export type CourseLevel = 'beginner' | 'intermediate' | 'advanced';
export type MaterialType = 'pdf' | 'image' | 'youtube';

/** What the instructor picks in the editor. "keep" leaves the current status alone. */
export type StatusChoice = 'keep' | 'draft' | 'pending';

export interface CourseMaterial {
  _id?: string;
  type: MaterialType;
  url: string;
  title: string;
  description?: string;
}

export interface QuizQuestion {
  _id?: string;
  question: string;
  options: string[];
  correctAnswer: number;
}

export interface InstructorCourse {
  _id: string;
  title: string;
  description: string;
  category: string;
  level: CourseLevel;
  status: CourseStatus;
  thumbnail: string;
  materials: CourseMaterial[];
  quizzes: QuizQuestion[];
  studentsEnrolled: number;
  createdAt: string;
  updatedAt: string;
}

/** Body sent to POST / PUT /dashboard/instructor/api/courses. */
export interface CoursePayload {
  title: string;
  description: string;
  category: string;
  level: CourseLevel;
  status?: 'draft' | 'pending';
  /** PUT only: the status the editor was opened with. The API answers 409 if it has changed since. */
  expectedStatus?: CourseStatus;
  thumbnail: string;
  materials: CourseMaterial[];
  quizzes: QuizQuestion[];
}

/**
 * Text limits (in characters, after trimming) enforced by the courses API.
 * The API and the editor's maxLength props both read them from here.
 */
export const LIMITS = {
  title: 200,
  description: 10000,
  category: 100,
  materialUrl: 2048,
  materialTitle: 300,
  materialDescription: 5000,
  question: 2000,
  option: 1000,
} as const;

/** Thrown by the save handler when the course's status changed after the editor opened. */
export class StatusConflictError extends Error {
  readonly currentStatus: CourseStatus;

  constructor(message: string, currentStatus: CourseStatus) {
    super(message);
    this.name = 'StatusConflictError';
    this.currentStatus = currentStatus;
  }
}

/** Editor-side items carry a client id so they can be reordered and edited safely. */
export type MaterialItem = CourseMaterial & { cid: string };
export type QuizItem = QuizQuestion & { cid: string };

export const CATEGORIES = [
  'Programming',
  'Data Science',
  'Design',
  'Business',
  'Marketing',
  'Music',
  'Photography',
  'Health & Fitness',
];

export const LEVELS: { value: CourseLevel; label: string }[] = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
];

const STATUSES: CourseStatus[] = ['draft', 'pending', 'approved', 'rejected', 'reported'];

export function isCourseStatus(value: unknown): value is CourseStatus {
  return typeof value === 'string' && (STATUSES as string[]).includes(value);
}

/** The option the editor starts on for a course: drafts and pending courses stay as they are, the rest "keep". */
export function defaultStatusChoice(current: CourseStatus | null): StatusChoice {
  if (!current) return 'draft';
  return current === 'draft' || current === 'pending' ? current : 'keep';
}

export const STATUS_LABEL: Record<CourseStatus, string> = {
  draft: 'Draft',
  pending: 'In review',
  approved: 'Published',
  rejected: 'Rejected',
  reported: 'Reported',
};

export const MATERIAL_LABEL: Record<MaterialType, string> = {
  pdf: 'PDF',
  image: 'Image',
  youtube: 'YouTube video',
};

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;

let seq = 0;
export function uid() {
  seq += 1;
  return `c${Date.now().toString(36)}${seq.toString(36)}`;
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asId(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined;
}

/** Coerces one course from the API into a safe, fully-typed shape. */
export function normalizeCourse(raw: Record<string, unknown>): InstructorCourse {
  const level = asString(raw.level) as CourseLevel;
  const status = asString(raw.status) as CourseStatus;
  const rawMaterials = Array.isArray(raw.materials) ? (raw.materials as Record<string, unknown>[]) : [];
  const rawQuizzes = Array.isArray(raw.quizzes) ? (raw.quizzes as Record<string, unknown>[]) : [];

  return {
    _id: asId(raw._id) ?? '',
    title: asString(raw.title, 'Untitled course'),
    description: asString(raw.description),
    category: asString(raw.category),
    level: LEVELS.some((l) => l.value === level) ? level : 'beginner',
    status: STATUSES.includes(status) ? status : 'draft',
    thumbnail: asString(raw.thumbnail),
    materials: rawMaterials
      .filter((m) => m && typeof m === 'object')
      .map((m) => ({
        _id: asId(m._id),
        type: (['pdf', 'image', 'youtube'].includes(asString(m.type)) ? m.type : 'pdf') as MaterialType,
        url: asString(m.url),
        title: asString(m.title),
        description: asString(m.description),
      })),
    quizzes: rawQuizzes
      .filter((q) => q && typeof q === 'object')
      .map((q) => ({
        _id: asId(q._id),
        question: asString(q.question),
        options: Array.isArray(q.options) ? q.options.map((o) => asString(o)) : [],
        correctAnswer: typeof q.correctAnswer === 'number' ? q.correctAnswer : 0,
      })),
    studentsEnrolled:
      typeof raw.studentsEnrolled === 'number'
        ? raw.studentsEnrolled
        : Array.isArray(raw.students)
          ? raw.students.length
          : 0,
    createdAt: asString(raw.createdAt),
    updatedAt: asString(raw.updatedAt) || asString(raw.createdAt),
  };
}

export function formatDate(value: string) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function plural(count: number, one: string, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`;
}

/** Reads the error message from either `{ error }` or `{ message }` responses. */
export async function readError(res: Response, fallback: string) {
  const data = (await res.json().catch(() => ({}))) as { error?: unknown; message?: unknown };
  const msg = typeof data.error === 'string' ? data.error : typeof data.message === 'string' ? data.message : '';
  return msg || fallback;
}

// ── YouTube ──────────────────────────────────────────────────────

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

/** Returns the 11-character video id for any common YouTube link, or null. */
export function parseYouTubeId(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
  let id: string | null = null;
  if (host === 'youtu.be') {
    id = url.pathname.split('/')[1] || null;
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    else id = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/)?.[1] ?? null;
  }
  return id && YT_ID.test(id) ? id : null;
}

/** Canonical form understood by every player in the app. */
export function youtubeWatchUrl(id: string) {
  return `https://www.youtube.com/watch?v=${id}`;
}

// ── Files ────────────────────────────────────────────────────────

/** Human-readable file name from a stored URL (blob or /uploads path). */
export function fileNameFromUrl(url: string) {
  const last = url.split(/[?#]/)[0].split('/').filter(Boolean).pop() || url;
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

export function stripExtension(name: string) {
  return name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
}

export function isUploadedFile(url: string) {
  if (url.startsWith('/uploads/')) return true;
  try {
    return /\.blob\.vercel-storage\.com$/i.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

export function materialSource(material: CourseMaterial) {
  if (material.type === 'youtube') {
    const id = parseYouTubeId(material.url);
    return id ? `youtu.be/${id}` : 'YouTube link';
  }
  return isUploadedFile(material.url) ? fileNameFromUrl(material.url) : 'External link';
}
