import { Types } from 'mongoose';
import { PHASE_PRODUCTION_BUILD } from 'next/constants';
import connectDB from '../../lib/db';
import { Course, Enrollment, User } from '../../model';
import type { CourseCardData } from '../CourseCard';

export type LandingCourse = CourseCardData & {
  category: string;
  lessonCount: number;
  /** Number of enrolments; only set for featured courses */
  learners?: number;
};

export type LandingStats = {
  learners: number;
  courses: number;
  lessons: number;
  instructors: number;
};

export type LandingSubject = { name: string; count: number };

export type LandingData = {
  /** Newest approved courses (hero index) */
  latest: LandingCourse[];
  /** Courses for the featured grid */
  featured: LandingCourse[];
  /** Approved course categories, most used first */
  subjects: LandingSubject[];
  /** null when the database could not be reached */
  stats: LandingStats | null;
};

type RawCourse = {
  _id: { toString(): string };
  title?: string;
  description?: string;
  category?: string;
  level?: string;
  thumbnail?: string | null;
  instructor?: { name?: string } | null;
  materials?: unknown[];
};

const EMPTY: LandingData = { latest: [], featured: [], subjects: [], stats: null };
const HERO_COUNT = 4;
const FEATURED_COUNT = 6;

function toLandingCourse(raw: RawCourse): LandingCourse {
  const description = (raw.description ?? '').trim();
  return {
    _id: raw._id.toString(),
    title: (raw.title ?? '').trim() || 'Untitled course',
    description: description.length > 220 ? `${description.slice(0, 217).trimEnd()}…` : description,
    category: (raw.category ?? '').trim() || 'General',
    level: raw.level,
    thumbnail: raw.thumbnail ?? null,
    instructorName: raw.instructor?.name ?? null,
    lessonCount: Array.isArray(raw.materials) ? raw.materials.length : 0,
  };
}

/**
 * Everything the landing page shows, in one round of queries. During
 * `next build` a database problem returns empty data so the build can still
 * prerender `/`. At runtime it throws instead, so ISR keeps serving the last
 * good page rather than caching an empty one.
 */
export async function getLandingData(): Promise<LandingData> {
  try {
    await connectDB();

    const [rawCourses, summary, subjectRows, learners] = await Promise.all([
      Course.find({ status: 'approved' })
        .sort({ createdAt: -1 })
        .limit(30)
        .select('title description category level thumbnail instructor materials.type')
        .populate('instructor', 'name')
        .lean(),
      Course.aggregate<{ courses: number; lessons: number; instructors: number }>([
        { $match: { status: 'approved' } },
        {
          $group: {
            _id: null,
            courses: { $sum: 1 },
            lessons: { $sum: { $size: { $ifNull: ['$materials', []] } } },
            instructors: { $addToSet: '$instructor' },
          },
        },
        { $project: { _id: 0, courses: 1, lessons: 1, instructors: { $size: '$instructors' } } },
      ]),
      Course.aggregate<{ name: string; count: number }>([
        { $match: { status: 'approved', category: { $type: 'string', $ne: '' } } },
        { $group: { _id: { $toLower: { $trim: { input: '$category' } } }, name: { $first: '$category' }, count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
        { $limit: 14 },
      ]),
      User.countDocuments({ role: 'student' }),
    ]);

    const courses = (rawCourses as unknown as RawCourse[]).map(toLandingCourse);
    const latest = courses.slice(0, HERO_COUNT);

    // Prefer courses that aren't already in the hero index, unless that leaves too few.
    const rest = courses.slice(HERO_COUNT);
    const pool = rest.length >= 3 ? rest : courses;

    // Order the featured pool by real enrolment counts (newest first on ties).
    let counts = new Map<string, number>();
    if (pool.length > 0) {
      const rows = await Enrollment.aggregate<{ _id: unknown; n: number }>([
        { $match: { course: { $in: pool.map((c) => new Types.ObjectId(c._id)) } } },
        { $group: { _id: '$course', n: { $sum: 1 } } },
      ]);
      counts = new Map(rows.map((r) => [String(r._id), r.n]));
    }
    const featured = pool
      .map((course, order) => ({ course: { ...course, learners: counts.get(course._id) ?? 0 }, order }))
      .sort((a, b) => (b.course.learners ?? 0) - (a.course.learners ?? 0) || a.order - b.order)
      .slice(0, FEATURED_COUNT)
      .map(({ course }) => course);

    const totals = summary[0] ?? { courses: 0, lessons: 0, instructors: 0 };

    return {
      latest,
      featured,
      subjects: subjectRows
        .map((row) => ({ name: String(row.name ?? '').trim(), count: row.count }))
        .filter((row) => row.name.length > 0),
      stats: {
        learners,
        courses: totals.courses,
        lessons: totals.lessons,
        instructors: totals.instructors,
      },
    };
  } catch (error) {
    console.error('Landing page data unavailable:', error instanceof Error ? error.message : error);
    if (process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) return EMPTY;
    throw error;
  }
}

const numberFormat = new Intl.NumberFormat('en-US');

export function formatCount(value: number) {
  return numberFormat.format(value);
}

export function plural(count: number, one: string, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`;
}
