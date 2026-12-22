import { authFetch } from '@/app/lib/session';

export type UserRole = 'student' | 'instructor' | 'admin';
/** 'none' lists accounts that haven't picked a role yet */
export type RoleFilter = 'all' | 'none' | UserRole;

export interface AdminUser {
  _id: string;
  name: string;
  email: string;
  /** Empty while a new account still has to pick a role */
  role: UserRole | '';
  image?: string;
  createdAt?: string;
  coursesCreated: number;
  coursesEnrolled: number;
}

export interface UserStats {
  totalUsers: number;
  students: number;
  instructors: number;
  admins: number;
  unassigned: number;
}

export interface UserFormValues {
  name: string;
  email: string;
  /** Empty only when editing an account that hasn't picked a role yet */
  role: UserRole | '';
  password: string;
}

export const ROLE_OPTIONS: { value: UserRole; label: string; description: string }[] = [
  { value: 'student', label: 'Student', description: 'Enrolls in courses, takes quizzes, earns certificates.' },
  { value: 'instructor', label: 'Instructor', description: 'Creates courses and submits them for review.' },
  { value: 'admin', label: 'Admin', description: 'Reviews courses and manages every account.' },
];

export const isUserRole = (value: unknown): value is UserRole =>
  value === 'student' || value === 'instructor' || value === 'admin';

export const isRoleFilter = (value: unknown): value is RoleFilter =>
  value === 'all' || value === 'none' || isUserRole(value);

export const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

export function formatJoined(iso?: string) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Real numbers only: courses owned and enrollments, or a dash. */
export function activitySummary(user: AdminUser) {
  const parts: string[] = [];
  if (user.coursesCreated > 0) parts.push(plural(user.coursesCreated, 'course'));
  if (user.coursesEnrolled > 0) parts.push(plural(user.coursesEnrolled, 'enrollment'));
  return parts.length ? parts.join(' · ') : '—';
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** JSON request to the admin API with the Bearer token; throws ApiError with the server's message. */
export async function adminRequest<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  let res: Response;
  try {
    res = await authFetch(url, { cache: 'no-store', ...init, headers });
  } catch {
    throw new ApiError('Network error. Check your connection and try again.', 0);
  }

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(json?.message || json?.error || `Request failed (${res.status})`, res.status);
  }
  return json as T;
}
