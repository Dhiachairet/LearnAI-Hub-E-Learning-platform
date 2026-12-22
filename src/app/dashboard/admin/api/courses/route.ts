import { Types } from 'mongoose';
import { NextResponse } from 'next/server';
import connectDB from '@/app/lib/db';
import { requireAdmin } from '../_lib/guard';
import Course from '@/app/model/Course';
import User from '@/app/model/User';
import Enrollment from '@/app/model/Enrollment';
import QuizAttempt from '@/app/model/QuizAttempt';
import { dbError, fail, isNonEmptyString, parseObjectId, readJson, revalidateCatalogue } from '../_lib/respond';

export const dynamic = 'force-dynamic';

const STATUSES = ['draft', 'pending', 'approved', 'rejected', 'reported'] as const;
type CourseStatus = (typeof STATUSES)[number];
const isStatus = (value: unknown): value is CourseStatus =>
  typeof value === 'string' && (STATUSES as readonly string[]).includes(value);

const LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
const isLevel = (value: unknown): value is (typeof LEVELS)[number] =>
  typeof value === 'string' && (LEVELS as readonly string[]).includes(value);

const COURSE_FIELDS = 'title description instructor category level status thumbnail materials quizzes createdAt updatedAt';

const statusMessage: Record<CourseStatus, string> = {
  approved: 'Course approved and published',
  rejected: 'Course rejected',
  reported: 'Course marked as reported and hidden from the catalogue',
  pending: 'Course moved back to the review queue',
  draft: 'Course returned to draft',
};

/** The instructor a course is assigned to must exist and be an instructor or admin. */
async function findAssignableInstructor(instructorId: unknown) {
  const id = parseObjectId(instructorId);
  if (!id) return { error: fail(400, 'A valid instructor id is required') };
  const instructor = await User.findOne({ _id: id, role: { $in: ['instructor', 'admin'] } })
    .select('_id')
    .lean();
  if (!instructor) return { error: fail(400, 'Instructor not found') };
  return { id };
}

// GET — every course (any status) with real enrolment counts, status totals
// and the instructor list for forms. Shape: { courses, stats, instructors }.
export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    await connectDB();

    // Enrolments left behind by deleted student accounts don't count.
    const userIds = await User.distinct('_id');
    const [courses, enrolmentRows, instructors] = await Promise.all([
      Course.find().select(COURSE_FIELDS).populate('instructor', 'name email').sort({ createdAt: -1 }).lean<
        Array<Record<string, unknown> & { _id: unknown; status?: string }>
      >(),
      Enrollment.aggregate<{ _id: unknown; count: number }>([
        { $match: { student: { $in: userIds } } },
        { $group: { _id: '$course', count: { $sum: 1 } } },
      ]),
      User.find({ role: 'instructor' }).select('name email').sort({ name: 1 }).lean(),
    ]);

    // Enrolment records are the single source for student counts.
    const enrolled = new Map(enrolmentRows.map((row) => [String(row._id), row.count]));

    const stats = {
      totalCourses: courses.length,
      draftCourses: 0,
      pendingCourses: 0,
      approvedCourses: 0,
      rejectedCourses: 0,
      reportedCourses: 0,
      totalEnrollments: 0,
    };

    const rows = courses.map((course) => {
      const studentsCount = enrolled.get(String(course._id)) ?? 0;
      stats.totalEnrollments += studentsCount;
      switch (course.status) {
        case 'draft':
          stats.draftCourses += 1;
          break;
        case 'pending':
          stats.pendingCourses += 1;
          break;
        case 'approved':
          stats.approvedCourses += 1;
          break;
        case 'rejected':
          stats.rejectedCourses += 1;
          break;
        case 'reported':
          stats.reportedCourses += 1;
          break;
      }
      return {
        ...course,
        // populate() leaves null when the instructor account no longer exists
        instructor: course.instructor ?? null,
        materials: Array.isArray(course.materials) ? course.materials : [],
        quizzes: Array.isArray(course.quizzes) ? course.quizzes : [],
        studentsCount,
        // older clients read this name
        studentsEnrolled: studentsCount,
      };
    });

    return NextResponse.json({ success: true, courses: rows, stats, instructors });
  } catch (error) {
    return dbError(error, 'Could not load courses', 'Admin courses GET');
  }
}

// POST — create a course on behalf of an instructor (not used by the UI today).
export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const body = await readJson(request);
  if (!body) return fail(400, 'Invalid request body');

  const { title, description, category, level, status, materials, quizzes, thumbnail } = body;
  if (!isNonEmptyString(title) || !isNonEmptyString(description) || !isNonEmptyString(category)) {
    return fail(400, 'Title, description, instructor and category are required');
  }
  if (level !== undefined && !isLevel(level)) return fail(400, 'Level must be beginner, intermediate or advanced');
  if (status !== undefined && !isStatus(status)) return fail(400, 'Unknown course status');
  if (materials !== undefined && !Array.isArray(materials)) return fail(400, 'Materials must be a list');
  if (quizzes !== undefined && !Array.isArray(quizzes)) return fail(400, 'Quizzes must be a list');

  try {
    await connectDB();

    const instructor = await findAssignableInstructor(body.instructorId);
    if (instructor.error) return instructor.error;

    const course = await Course.create({
      title: title.trim(),
      description: description.trim(),
      category: category.trim(),
      instructor: instructor.id,
      level: level ?? 'beginner',
      status: status ?? 'pending',
      thumbnail: typeof thumbnail === 'string' ? thumbnail : undefined,
      materials: materials ?? [],
      quizzes: quizzes ?? [],
    });
    await course.populate('instructor', 'name email');

    if (course.status === 'approved') revalidateCatalogue(String(course._id));

    return NextResponse.json(
      { success: true, message: 'Course created', course: { ...course.toObject(), studentsCount: 0, studentsEnrolled: 0 } },
      { status: 201 },
    );
  } catch (error) {
    return dbError(error, 'Could not create the course', 'Admin courses POST');
  }
}

// PUT — moderate (any status → any status) and/or edit a course.
export async function PUT(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const body = await readJson(request);
  if (!body) return fail(400, 'Invalid request body');

  const id = parseObjectId(body.id);
  if (!id) return fail(400, 'A valid course id is required');

  const { title, description, category, level, status, materials, quizzes, thumbnail } = body;
  const update: Record<string, unknown> = {};

  if (title !== undefined) {
    if (!isNonEmptyString(title)) return fail(400, 'Title cannot be empty');
    update.title = title.trim();
  }
  if (description !== undefined) {
    if (!isNonEmptyString(description)) return fail(400, 'Description cannot be empty');
    update.description = description.trim();
  }
  if (category !== undefined) {
    if (!isNonEmptyString(category)) return fail(400, 'Category cannot be empty');
    update.category = category.trim();
  }
  if (level !== undefined) {
    if (!isLevel(level)) return fail(400, 'Level must be beginner, intermediate or advanced');
    update.level = level;
  }
  if (status !== undefined) {
    if (!isStatus(status)) return fail(400, 'Unknown course status');
    update.status = status;
  }
  if (thumbnail !== undefined) {
    if (thumbnail !== null && typeof thumbnail !== 'string') return fail(400, 'Thumbnail must be a URL');
    update.thumbnail = thumbnail ?? '';
  }
  if (materials !== undefined) {
    if (!Array.isArray(materials)) return fail(400, 'Materials must be a list');
    update.materials = materials;
  }
  if (quizzes !== undefined) {
    if (!Array.isArray(quizzes)) return fail(400, 'Quizzes must be a list');
    update.quizzes = quizzes;
  }

  try {
    await connectDB();

    if (body.instructorId !== undefined) {
      const instructor = await findAssignableInstructor(body.instructorId);
      if (instructor.error) return instructor.error;
      update.instructor = instructor.id;
    }

    if (Object.keys(update).length === 0) return fail(400, 'Nothing to update');
    update.updatedAt = new Date();

    const course = await Course.findByIdAndUpdate(id, update, { new: true, runValidators: true })
      .select(COURSE_FIELDS)
      .populate('instructor', 'name email')
      .lean<Record<string, unknown>>();

    if (!course) return fail(404, 'Course not found');

    revalidateCatalogue(id);

    const userIds = await User.distinct('_id');
    const studentsCount = await Enrollment.countDocuments({ course: id, student: { $in: userIds } });
    const message = isStatus(status) ? statusMessage[status] : 'Course updated';

    return NextResponse.json({
      success: true,
      message,
      course: { ...course, instructor: course.instructor ?? null, studentsCount, studentsEnrolled: studentsCount },
    });
  } catch (error) {
    return dbError(error, 'Could not update the course', 'Admin courses PUT');
  }
}

// DELETE ?id= — removes the course with its enrolments and quiz attempts.
export async function DELETE(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const id = parseObjectId(new URL(request.url).searchParams.get('id'));
  if (!id) return fail(400, 'A valid course id is required');

  try {
    await connectDB();

    const course = await Course.findById(id).select('_id').lean();
    if (!course) return fail(404, 'Course not found');

    const courseId = new Types.ObjectId(id);
    await Promise.all([
      Enrollment.deleteMany({ course: courseId }),
      QuizAttempt.deleteMany({ courseId }),
      User.updateMany({ 'enrolledCourses.course': courseId }, { $pull: { enrolledCourses: { course: courseId } } }),
    ]);
    await Course.deleteOne({ _id: id });

    revalidateCatalogue(id);

    return NextResponse.json({ success: true, message: 'Course deleted' });
  } catch (error) {
    return dbError(error, 'Could not delete the course', 'Admin courses DELETE');
  }
}
