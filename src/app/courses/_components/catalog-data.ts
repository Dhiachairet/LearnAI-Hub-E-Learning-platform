import type { CourseCardData } from '../../components/CourseCard';

/**
 * Shape returned by GET /auth/api/courses. Typed loosely on purpose: the
 * endpoint is moving from `quizzes[]` + material urls to `quizCount` and
 * url-less materials, and older records may miss fields entirely.
 */
type ApiCourse = {
  _id?: unknown;
  title?: unknown;
  description?: unknown;
  category?: unknown;
  level?: unknown;
  thumbnail?: unknown;
  instructor?: { name?: unknown } | string | null;
  materials?: unknown;
  quizzes?: unknown;
  quizCount?: unknown;
  createdAt?: unknown;
};

export type CatalogCourse = CourseCardData & {
  title: string;
  categoryKey: string;
  levelKey: Level | '';
  lessonCount: number;
  quizCount: number;
  createdAt: number;
  searchText: string;
};

export const LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export type Level = (typeof LEVELS)[number];

export const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'title', label: 'Title A–Z' },
  { value: 'lessons', label: 'Most lessons' },
] as const;
export type SortKey = (typeof SORTS)[number]['value'];
export const DEFAULT_SORT: SortKey = 'newest';

/** Sentinel for the "All" category tab (real category names are never empty). */
export const ALL = '*';

const str = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

export const categoryKey = (value: string) => value.trim().toLowerCase();

export function parseLevel(value: string | null): Level | 'all' {
  const v = (value ?? '').toLowerCase();
  return (LEVELS as readonly string[]).includes(v) ? (v as Level) : 'all';
}

export function parseSort(value: string | null): SortKey {
  return SORTS.some((s) => s.value === value) ? (value as SortKey) : DEFAULT_SORT;
}

export function normalizeCourse(input: unknown): CatalogCourse | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as ApiCourse;
  const id = str(raw._id);
  if (!id) return null;

  const title = str(raw.title) || 'Untitled course';
  const description = str(raw.description);
  const category = str(raw.category);
  const level = str(raw.level).toLowerCase();
  const instructorName =
    raw.instructor && typeof raw.instructor === 'object' ? str(raw.instructor.name) || null : null;
  const lessonCount = Array.isArray(raw.materials) ? raw.materials.length : 0;
  const quizCount =
    typeof raw.quizCount === 'number' ? raw.quizCount : Array.isArray(raw.quizzes) ? raw.quizzes.length : 0;
  const created = typeof raw.createdAt === 'string' ? Date.parse(raw.createdAt) : NaN;

  return {
    _id: id,
    title,
    description,
    category: category || undefined,
    level: level || undefined,
    thumbnail: str(raw.thumbnail) || null,
    instructorName,
    lessonCount,
    quizCount,
    categoryKey: categoryKey(category),
    levelKey: (LEVELS as readonly string[]).includes(level) ? (level as Level) : '',
    createdAt: Number.isFinite(created) ? created : 0,
    searchText: [title, description, category, instructorName ?? ''].join(' ').toLowerCase(),
  };
}

export type CategoryOption = { key: string; label: string; count: number };

/** Categories present in the data, grouped case-insensitively, most courses first. */
export function collectCategories(courses: CatalogCourse[]): CategoryOption[] {
  const map = new Map<string, CategoryOption>();
  for (const course of courses) {
    if (!course.categoryKey || !course.category) continue;
    const entry = map.get(course.categoryKey);
    if (entry) entry.count += 1;
    else map.set(course.categoryKey, { key: course.categoryKey, label: course.category, count: 1 });
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

export function sortCourses(courses: CatalogCourse[], sort: SortKey): CatalogCourse[] {
  const list = [...courses];
  switch (sort) {
    case 'oldest':
      return list.sort((a, b) => a.createdAt - b.createdAt);
    case 'title':
      return list.sort((a, b) => collator.compare(a.title, b.title));
    case 'lessons':
      return list.sort((a, b) => b.lessonCount - a.lessonCount || b.createdAt - a.createdAt);
    case 'newest':
    default:
      return list.sort((a, b) => b.createdAt - a.createdAt);
  }
}

export function matchesQuery(course: CatalogCourse, query: string) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  return terms.every((term) => course.searchText.includes(term));
}
