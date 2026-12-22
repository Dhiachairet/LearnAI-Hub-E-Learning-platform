import { NextResponse } from 'next/server';
import { isValidObjectId, type Types } from 'mongoose';
import connectDB from '@/app/lib/db';
import { requireAuth } from '@/app/lib/auth';
import {
  applyProgress,
  createCertificate,
  restoreQuizPass,
  serializeEnrollment,
  type CertificateDTO,
  type CourseShape,
  type EnrollmentDoc,
} from '@/app/lib/certificates';
import Course from '@/app/model/Course';
import Enrollment from '@/app/model/Enrollment';
import QuizAttempt from '@/app/model/QuizAttempt';

export const dynamic = 'force-dynamic';

function fail(status: number, message: string) {
  return NextResponse.json({ success: false, error: message, message }, { status });
}

interface AttemptRow {
  _id: Types.ObjectId;
  score: number;
  totalQuestions: number;
  passed: boolean;
  completedAt?: Date;
}

/**
 * Enrollment status of the signed-in student for one course. Also brings old
 * records up to date: progress is recomputed from the current materials,
 * finished no-quiz courses are completed and missing certificates are issued.
 */
export async function GET(request: Request) {
  const auth = requireAuth(request, ['student']);
  if (auth.error) return auth.error;
  const studentId = auth.user.id;

  const courseId = new URL(request.url).searchParams.get('courseId');
  if (!courseId || !isValidObjectId(courseId) || !isValidObjectId(studentId)) {
    return fail(400, 'A valid course id is required');
  }

  try {
    await connectDB();

    const enrollment = (await Enrollment.findOne({ course: courseId, student: studentId })) as EnrollmentDoc | null;
    if (!enrollment) {
      return NextResponse.json({ success: true, isEnrolled: false, enrollment: null, quizAttempts: [], certificate: null });
    }

    const course = await Course.findById(courseId).select('materials._id quizzes._id').lean<CourseShape | null>();

    let certificate: CertificateDTO | null = null;
    if (course) {
      const restored = await restoreQuizPass(enrollment, course);
      const { changed } = applyProgress(enrollment, course);
      if (restored || changed) await enrollment.save();
      if (enrollment.completed) {
        certificate = await createCertificate(enrollment).catch((error) => {
          console.error('Certificate backfill failed:', error instanceof Error ? error.message : error);
          return null;
        });
      }
    }

    const attempts = await QuizAttempt.find({ studentId, courseId })
      .sort({ completedAt: -1 })
      .select('score totalQuestions passed completedAt')
      .lean<AttemptRow[]>();

    return NextResponse.json({
      success: true,
      isEnrolled: true,
      enrollment: serializeEnrollment(enrollment),
      quizAttempts: attempts.map((a) => ({
        _id: String(a._id),
        score: a.score,
        totalQuestions: a.totalQuestions,
        passed: a.passed,
        percentage: a.totalQuestions > 0 ? Math.round((a.score / a.totalQuestions) * 100) : 0,
        completedAt: a.completedAt ?? null,
      })),
      certificate,
    });
  } catch (error) {
    console.error('Error checking enrollment:', error instanceof Error ? error.message : error);
    return fail(500, 'Failed to check enrollment status');
  }
}
