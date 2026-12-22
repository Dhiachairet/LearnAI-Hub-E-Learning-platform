import { NextResponse } from 'next/server';
import { isValidObjectId, type Types } from 'mongoose';
import connectDB from '@/app/lib/db';
import { requireAuth } from '@/app/lib/auth';
import Certificate from '@/app/model/Certificate';
import Enrollment from '@/app/model/Enrollment';

type PopulatedCourse = {
  _id: Types.ObjectId;
  title?: string;
  description?: string;
  category?: string;
  level?: string;
  thumbnail?: string;
  status?: string;
  materials?: { _id: Types.ObjectId; title?: string }[];
  quizzes?: { _id: Types.ObjectId }[];
  instructor?: { _id: Types.ObjectId; name?: string } | null;
};

type EnrollmentDoc = {
  _id: Types.ObjectId;
  course: PopulatedCourse | null;
  progress?: number;
  completed?: boolean;
  quizPassed?: boolean;
  completedAt?: Date;
  enrolledAt?: Date;
  lastAccessed?: Date;
  completedMaterials?: { materialId: string; completedAt?: Date }[];
};

type ActivityAction = 'enrolled' | 'started' | 'completed';

type Activity = {
  _id: string;
  courseId: string;
  courseTitle: string;
  action: ActivityAction;
  lessonTitle?: string;
  text: string;
  timestamp: string;
};

const ACTIVITY_LIMIT = 8;

function courseHasQuiz(course: PopulatedCourse) {
  return (course.quizzes?.length ?? 0) > 0;
}

/**
 * Same rule as learningState() on the course page: a course with a quiz only
 * counts as completed once the quiz is passed, unless a certificate was already
 * issued (e.g. the instructor added the quiz after the student finished).
 */
function isCompleted(enrollment: EnrollmentDoc & { course: PopulatedCourse }, certified: Set<string>) {
  return (
    Boolean(enrollment.completed) &&
    (!courseHasQuiz(enrollment.course) || Boolean(enrollment.quizPassed) || certified.has(String(enrollment._id)))
  );
}

function errorResponse(message: string, status: number) {
  return NextResponse.json({ success: false, error: message, message }, { status });
}

function toIso(...dates: (Date | undefined | null)[]) {
  for (const d of dates) {
    if (!d) continue;
    const time = new Date(d).getTime();
    if (Number.isFinite(time)) return new Date(time).toISOString();
  }
  return null;
}

export async function GET(request: Request) {
  const auth = requireAuth(request, ['student']);
  if (auth.error) return auth.error;

  const studentId = auth.user.id;
  if (!isValidObjectId(studentId)) {
    return errorResponse('Your session is invalid. Please sign in again.', 401);
  }

  try {
    await connectDB();

    const [enrollments, certificates] = await Promise.all([
      Enrollment.find({ student: studentId })
        .populate({
          path: 'course',
          select: 'title description category level thumbnail status instructor materials._id materials.title quizzes._id',
          populate: { path: 'instructor', select: 'name' },
        })
        .sort({ lastAccessed: -1 })
        .lean() as unknown as Promise<EnrollmentDoc[]>,
      Certificate.find({ studentId }).select('enrollmentId').lean() as unknown as Promise<
        { enrollmentId?: Types.ObjectId }[]
      >,
    ]);
    // Enrollments that already hold a certificate.
    const certified = new Set(certificates.map((c) => String(c.enrollmentId)));

    // Enrollments whose course was deleted populate to null — skip them
    // instead of failing the whole dashboard.
    const valid = enrollments.filter(
      (e): e is EnrollmentDoc & { course: PopulatedCourse } => Boolean(e.course && e.course._id),
    );

    const enrolledCourses = valid.map((enrollment) => {
      const course = enrollment.course;
      const materials = course.materials ?? [];
      const materialIds = new Set(materials.map((m) => String(m._id)));
      const doneIds = new Set(
        (enrollment.completedMaterials ?? [])
          .map((m) => String(m.materialId))
          .filter((id) => materialIds.has(id)),
      );
      const completed = isCompleted(enrollment, certified);
      const nextLesson = completed ? undefined : materials.find((m) => !doneIds.has(String(m._id)));

      // Same rule as applyProgress() in lib/certificates (the quiz counts as one
      // step), computed from the current materials so a stored value that went
      // stale after the course changed can't disagree with the lesson count.
      const hasQuiz = courseHasQuiz(course);
      const steps = materials.length + (hasQuiz ? 1 : 0);
      const doneSteps = doneIds.size + (hasQuiz && enrollment.quizPassed ? 1 : 0);
      const progress = completed ? 100 : steps > 0 ? Math.round((doneSteps / steps) * 100) : 0;

      return {
        _id: String(course._id),
        enrollmentId: String(enrollment._id),
        title: course.title || 'Untitled course',
        description: course.description || '',
        category: course.category || '',
        level: course.level || 'beginner',
        thumbnail: course.thumbnail || null,
        // Students can only open approved courses.
        available: course.status === 'approved',
        progress,
        completed,
        completedAt: completed ? toIso(enrollment.completedAt) : null,
        enrolledAt: toIso(enrollment.enrolledAt),
        lastAccessed: toIso(enrollment.lastAccessed, enrollment.enrolledAt),
        instructor: { name: course.instructor?.name || 'Instructor' },
        totalLessons: materials.length,
        completedLessons: doneIds.size,
        nextLesson: nextLesson?.title || null,
      };
    });

    const total = enrolledCourses.length;
    const completedCourses = enrolledCourses.filter((c) => c.completed).length;
    const stats = {
      totalCourses: total,
      inProgressCourses: total - completedCourses,
      notStartedCourses: enrolledCourses.filter((c) => !c.completed && c.progress === 0).length,
      completedCourses,
      averageProgress: total ? Math.round(enrolledCourses.reduce((sum, c) => sum + c.progress, 0) / total) : 0,
      lessonsCompleted: enrolledCourses.reduce((sum, c) => sum + c.completedLessons, 0),
    };

    // Timeline built from real events: enrolment, each finished lesson, course completion.
    const recentActivity: Activity[] = [];
    for (const enrollment of valid) {
      const course = enrollment.course;
      const courseId = String(course._id);
      const courseTitle = course.title || 'Untitled course';
      const enrollmentId = String(enrollment._id);
      const titles = new Map((course.materials ?? []).map((m) => [String(m._id), m.title]));

      const enrolledAt = toIso(enrollment.enrolledAt);
      if (enrolledAt) {
        recentActivity.push({
          _id: `${enrollmentId}-enrolled`,
          courseId,
          courseTitle,
          action: 'enrolled',
          text: `Enrolled in ${courseTitle}`,
          timestamp: enrolledAt,
        });
      }

      const seenLessons = new Set<string>();
      for (const material of enrollment.completedMaterials ?? []) {
        const materialId = String(material.materialId);
        const timestamp = toIso(material.completedAt);
        if (!timestamp || seenLessons.has(materialId)) continue;
        seenLessons.add(materialId);
        const lessonTitle = titles.get(materialId);
        recentActivity.push({
          _id: `${enrollmentId}-lesson-${materialId}`,
          courseId,
          courseTitle,
          action: 'started',
          lessonTitle,
          text: lessonTitle ? `Finished “${lessonTitle}” in ${courseTitle}` : `Finished a lesson in ${courseTitle}`,
          timestamp,
        });
      }

      if (isCompleted(enrollment, certified)) {
        const timestamp = toIso(enrollment.completedAt, enrollment.lastAccessed);
        if (timestamp) {
          recentActivity.push({
            _id: `${enrollmentId}-completed`,
            courseId,
            courseTitle,
            action: 'completed',
            text: `Completed ${courseTitle}`,
            timestamp,
          });
        }
      }
    }

    recentActivity.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

    return NextResponse.json({
      success: true,
      enrolledCourses,
      stats,
      recentActivity: recentActivity.slice(0, ACTIVITY_LIMIT),
    });
  } catch (error) {
    console.error('Student courses error:', error instanceof Error ? error.message : error);
    return errorResponse('Failed to fetch student data', 500);
  }
}
