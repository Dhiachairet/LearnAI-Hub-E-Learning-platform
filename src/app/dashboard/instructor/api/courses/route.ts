import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import mongoose, { isValidObjectId } from 'mongoose';
import connectDB from '../../../../lib/db';
import { requireAuth } from '../../../../lib/auth';
import { Course, Enrollment, QuizAttempt, User } from '../../../../model';
import { LIMITS, STATUS_LABEL } from '../../courses/_components/course-model';

// Instructor course management. Instructors act only on their own courses;
// admins may update or delete any course. Status changes beyond draft/pending
// (approve, reject, report) belong to the admin API.

type ActorRole = 'instructor' | 'admin';
const ROLES: ActorRole[] = ['instructor', 'admin'];
const LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
const ALL_STATUSES = ['draft', 'pending', 'approved', 'rejected', 'reported'] as const;
const INSTRUCTOR_STATUSES = ['draft', 'pending'] as const;
const MATERIAL_TYPES = ['pdf', 'image', 'youtube'] as const;

type CourseStatus = (typeof ALL_STATUSES)[number];

interface MaterialInput {
  _id?: string;
  type: (typeof MATERIAL_TYPES)[number];
  url: string;
  title: string;
  description: string;
}

interface QuizInput {
  _id?: string;
  question: string;
  options: string[];
  correctAnswer: number;
}

interface LeanStudent {
  _id: mongoose.Types.ObjectId;
  name?: string;
  email?: string;
}

interface LeanCourse {
  _id: mongoose.Types.ObjectId;
  title: string;
  description: string;
  category: string;
  level?: string;
  status: CourseStatus;
  thumbnail?: string;
  materials?: unknown[];
  quizzes?: unknown[];
  students?: (LeanStudent | null)[];
  createdAt?: Date;
  updatedAt?: Date;
}

class BadRequest extends Error {}

function errorResponse(message: string, status: number, extra?: Record<string, unknown>) {
  return NextResponse.json({ success: false, error: message, message, ...extra }, { status });
}

// Best effort: the change is already saved, so a failed revalidation must not turn into a 500.
function revalidateCatalog() {
  try {
    revalidatePath('/');
    revalidatePath('/courses');
  } catch (error) {
    console.error('Instructor courses API: revalidation failed:', error instanceof Error ? error.message : error);
  }
}

interface Actor {
  id: string;
  role: ActorRole;
}

type ActorResult = { actor: Actor; error?: undefined } | { actor?: undefined; error: NextResponse };

/**
 * requireAuth plus a database check. Tokens live for days, so a deleted or
 * demoted account must lose access straight away; permissions use the role
 * stored in the database rather than the one in the token.
 */
async function requireInstructor(request: NextRequest): Promise<ActorResult> {
  const auth = requireAuth(request, ROLES);
  if (auth.error) return { error: auth.error };
  if (!/^[a-f0-9]{24}$/i.test(auth.user.id)) return { error: errorResponse('Authentication required', 401) };

  try {
    await connectDB();
    const account = await User.findById(auth.user.id)
      .select('role')
      .lean<{ _id: mongoose.Types.ObjectId; role?: string } | null>();
    if (!account) return { error: errorResponse('Your account no longer exists. Please sign in again.', 401) };
    if (account.role !== 'instructor' && account.role !== 'admin') {
      return { error: errorResponse('Your instructor access has been removed. Please sign in again.', 403) };
    }
    return { actor: { id: String(account._id), role: account.role } };
  } catch (error) {
    console.error('Instructor courses API: access check failed:', error instanceof Error ? error.message : error);
    return { error: errorResponse('Could not verify your access. Please try again.', 500) };
  }
}

/** Instructors may only move a course to draft or pending; admins to any valid status. */
function allowedStatus(value: unknown, role: ActorRole): CourseStatus | null {
  if (typeof value !== 'string') return null;
  const allowed: readonly string[] = role === 'admin' ? ALL_STATUSES : INSTRUCTOR_STATUSES;
  return allowed.includes(value) ? (value as CourseStatus) : null;
}

/** Allows http(s) URLs and site-relative paths; rejects javascript:, data: and other schemes. */
function isSafeUrl(value: string) {
  // Browsers ignore control characters and whitespace inside a scheme ("java\nscript:").
  const compact = value.replace(/[\u0000- \u007f]/g, '');
  if (!compact) return false;
  if (/^https?:\/\//i.test(compact)) return true;
  return !/^[a-z][a-z0-9+.-]*:/i.test(compact);
}

function readText(value: unknown, field: string, { required = false, max = 10000 } = {}): string | undefined {
  if (value === undefined || value === null) {
    if (required) throw new BadRequest(`${field} is required`);
    return undefined;
  }
  if (typeof value !== 'string') throw new BadRequest(`${field} must be text`);
  const trimmed = value.trim();
  if (required && !trimmed) throw new BadRequest(`${field} is required`);
  if (trimmed.length > max) throw new BadRequest(`${field} is too long (max ${max} characters)`);
  return trimmed;
}

function readLevel(value: unknown): (typeof LEVELS)[number] | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string' || !(LEVELS as readonly string[]).includes(value)) {
    throw new BadRequest('Level must be beginner, intermediate or advanced');
  }
  return value as (typeof LEVELS)[number];
}

function readThumbnail(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw new BadRequest('Thumbnail must be a URL');
  const trimmed = value.trim();
  if (trimmed && !isSafeUrl(trimmed)) throw new BadRequest('Thumbnail must be an http(s) URL or an uploaded file');
  return trimmed;
}

function keepId(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  const id = String(value);
  return isValidObjectId(id) ? id : undefined;
}

// Existing _ids are kept so students' completed-material progress stays attached.
function readMaterials(value: unknown): MaterialInput[] | undefined {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value)) throw new BadRequest('Materials must be a list');
  return value.map((raw, index) => {
    const label = `Material ${index + 1}`;
    if (!raw || typeof raw !== 'object') throw new BadRequest(`${label} is invalid`);
    const item = raw as Record<string, unknown>;
    if (typeof item.type !== 'string' || !(MATERIAL_TYPES as readonly string[]).includes(item.type)) {
      throw new BadRequest(`${label}: type must be pdf, image or youtube`);
    }
    const url = readText(item.url, `${label} URL`, { required: true, max: LIMITS.materialUrl })!;
    if (!isSafeUrl(url)) throw new BadRequest(`${label}: URL must be an http(s) link or an uploaded file`);
    const material: MaterialInput = {
      type: item.type as MaterialInput['type'],
      url,
      title: readText(item.title, `${label} title`, { required: true, max: LIMITS.materialTitle })!,
      description: readText(item.description, `${label} description`, { max: LIMITS.materialDescription }) ?? '',
    };
    const id = keepId(item._id);
    if (id) material._id = id;
    return material;
  });
}

function readQuizzes(value: unknown): QuizInput[] | undefined {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value)) throw new BadRequest('Quiz questions must be a list');
  return value.map((raw, index) => {
    const label = `Question ${index + 1}`;
    if (!raw || typeof raw !== 'object') throw new BadRequest(`${label} is invalid`);
    const item = raw as Record<string, unknown>;
    const question = readText(item.question, label, { required: true, max: LIMITS.question })!;
    if (!Array.isArray(item.options)) throw new BadRequest(`${label}: options are missing`);
    const options = item.options.map((option, i) =>
      readText(option, `${label}, option ${i + 1}`, { required: true, max: LIMITS.option })!,
    );
    if (options.length < 2) throw new BadRequest(`${label}: add at least two options`);
    const correctAnswer = Number(item.correctAnswer);
    if (!Number.isInteger(correctAnswer) || correctAnswer < 0 || correctAnswer >= options.length) {
      throw new BadRequest(`${label}: choose which option is correct`);
    }
    const quiz: QuizInput = { question, options, correctAnswer };
    const id = keepId(item._id);
    if (id) quiz._id = id;
    return quiz;
  });
}

async function readJson(request: NextRequest): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
    return body as Record<string, unknown>;
  } catch {
    throw new BadRequest('Request body must be a JSON object');
  }
}

function handleError(error: unknown, action: string) {
  if (error instanceof BadRequest) return errorResponse(error.message, 400);
  if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    return errorResponse(error.message, 400);
  }
  console.error(`Instructor courses API: failed to ${action}:`, error instanceof Error ? error.message : error);
  return errorResponse(`Failed to ${action}`, 500);
}

function serializeCourse(course: {
  _id: mongoose.Types.ObjectId;
  title: string;
  description: string;
  category: string;
  level?: string;
  status: string;
  thumbnail?: string;
  materials?: unknown;
  quizzes?: unknown;
  createdAt?: Date;
  updatedAt?: Date;
}) {
  return {
    _id: course._id.toString(),
    title: course.title,
    description: course.description,
    category: course.category,
    level: course.level,
    status: course.status,
    thumbnail: course.thumbnail,
    materials: course.materials ?? [],
    quizzes: course.quizzes ?? [],
    createdAt: course.createdAt,
    updatedAt: course.updatedAt,
  };
}

export async function GET(request: NextRequest) {
  const auth = await requireInstructor(request);
  if (auth.error) return auth.error;
  const { actor } = auth;

  try {
    const courses = (await Course.find({ instructor: actor.id })
      .populate('students', 'name email')
      .sort({ createdAt: -1 })
      .lean()) as unknown as LeanCourse[];

    const countByStatus = (status: CourseStatus) => courses.filter((c) => c.status === status).length;
    // populate() drops deleted users, so counts match the students actually listed.
    const studentLists = courses.map((c) => (c.students ?? []).filter((s): s is LeanStudent => Boolean(s)));
    const uniqueStudents = new Set(studentLists.flat().map((s) => String(s._id))).size;

    const stats = {
      totalCourses: courses.length,
      publishedCourses: countByStatus('approved'),
      draftCourses: countByStatus('draft'),
      pendingCourses: countByStatus('pending'),
      rejectedCourses: countByStatus('rejected'),
      reportedCourses: countByStatus('reported'),
      totalStudents: studentLists.reduce((sum, list) => sum + list.length, 0),
      uniqueStudents,
    };

    return NextResponse.json({
      success: true,
      courses: courses.map((course, i) => ({
        ...serializeCourse(course),
        students: studentLists[i],
        studentsEnrolled: studentLists[i].length,
      })),
      stats,
    });
  } catch (error) {
    return handleError(error, 'fetch courses');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireInstructor(request);
  if (auth.error) return auth.error;
  const { actor } = auth;

  try {
    const body = await readJson(request);
    const course = new Course({
      title: readText(body.title, 'Title', { required: true, max: LIMITS.title }),
      description: readText(body.description, 'Description', { required: true, max: LIMITS.description }),
      category: readText(body.category, 'Category', { required: true, max: LIMITS.category }),
      level: readLevel(body.level) ?? 'beginner',
      // New courses start as drafts unless the instructor submits them for review straight away.
      status: allowedStatus(body.status, actor.role) ?? 'draft',
      thumbnail: readThumbnail(body.thumbnail) ?? '',
      materials: readMaterials(body.materials) ?? [],
      quizzes: readQuizzes(body.quizzes) ?? [],
      instructor: actor.id,
      students: [],
    });
    await course.save();
    revalidateCatalog();

    return NextResponse.json({
      success: true,
      message: 'Course created successfully',
      course: { ...serializeCourse(course), instructor: actor.id },
    });
  } catch (error) {
    return handleError(error, 'create course');
  }
}

export async function PUT(request: NextRequest) {
  const auth = await requireInstructor(request);
  if (auth.error) return auth.error;
  const { actor } = auth;

  try {
    const body = await readJson(request);
    const id = typeof body.id === 'string' ? body.id : typeof body._id === 'string' ? body._id : '';
    if (!id || !isValidObjectId(id)) return errorResponse('A valid course id is required', 400);

    // Validate everything before touching the document.
    const title = readText(body.title, 'Title', { max: LIMITS.title });
    const description = readText(body.description, 'Description', { max: LIMITS.description });
    const category = readText(body.category, 'Category', { max: LIMITS.category });
    const level = readLevel(body.level);
    const status = allowedStatus(body.status, actor.role);
    const thumbnail = readThumbnail(body.thumbnail);
    const materials = readMaterials(body.materials);
    const quizzes = readQuizzes(body.quizzes);

    const course = await Course.findById(id);
    if (!course) return errorResponse('Course not found', 404);
    if (actor.role !== 'admin' && String(course.instructor) !== actor.id) {
      return errorResponse('You can only edit your own courses', 403);
    }
    // Optimistic check: a status change made from a stale editor (e.g. after an admin
    // approved the course) must not silently overwrite the newer status.
    const expectedStatus = body.expectedStatus;
    if (status && typeof expectedStatus === 'string' && expectedStatus !== course.status) {
      const label = STATUS_LABEL[course.status as CourseStatus] ?? course.status;
      return errorResponse(
        `This course's status changed to "${label}" after you opened it. Nothing was saved. Check the status and save again.`,
        409,
        { currentStatus: course.status },
      );
    }

    if (title) course.title = title;
    if (description) course.description = description;
    if (category) course.category = category;
    if (level) course.level = level;
    // A disallowed status (e.g. "approved" from an instructor) is ignored and the
    // current one kept, so editing an approved course leaves it approved.
    if (status) course.status = status;
    if (thumbnail !== undefined) course.thumbnail = thumbnail;
    if (materials !== undefined) course.materials = materials;
    if (quizzes !== undefined) course.quizzes = quizzes;
    course.updatedAt = new Date();

    await course.save();
    revalidateCatalog();

    return NextResponse.json({
      success: true,
      message: 'Course updated successfully',
      course: serializeCourse(course),
    });
  } catch (error) {
    return handleError(error, 'update course');
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireInstructor(request);
  if (auth.error) return auth.error;
  const { actor } = auth;

  try {
    const id = new URL(request.url).searchParams.get('id');
    if (!id) return errorResponse('Course ID is required', 400);
    if (!isValidObjectId(id)) return errorResponse('Invalid course ID', 400);

    const course = await Course.findById(id).select('instructor');
    if (!course) return errorResponse('Course not found', 404);
    if (actor.role !== 'admin' && String(course.instructor) !== actor.id) {
      return errorResponse('You can only delete your own courses', 403);
    }

    await Course.deleteOne({ _id: id });
    const [enrollments, attempts] = await Promise.all([
      Enrollment.deleteMany({ course: id }),
      QuizAttempt.deleteMany({ courseId: id }),
      User.updateMany({ 'enrolledCourses.course': id }, { $pull: { enrolledCourses: { course: id } } }),
    ]);
    revalidateCatalog();

    return NextResponse.json({
      success: true,
      message: 'Course deleted successfully',
      removed: { enrollments: enrollments.deletedCount ?? 0, quizAttempts: attempts.deletedCount ?? 0 },
    });
  } catch (error) {
    return handleError(error, 'delete course');
  }
}
