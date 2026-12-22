import { NextResponse } from 'next/server';
import { isValidObjectId } from 'mongoose';
import connectDB from '@/app/lib/db';
import { requireAuth } from '@/app/lib/auth';
import {
  createCertificate,
  restoreQuizPass,
  type CourseShape,
  type EnrollmentDoc,
} from '@/app/lib/certificates';
import Course from '@/app/model/Course';
import Enrollment from '@/app/model/Enrollment';
import { GET as getCertificates } from '../route';

export const dynamic = 'force-dynamic';

function fail(status: number, message: string) {
  return NextResponse.json({ success: false, error: message, message }, { status });
}

/** Same as GET /auth/api/certificate: only the signed-in user's certificates. */
export async function GET(request: Request) {
  return getCertificates(request);
}

/**
 * Issues (or returns) the certificate for the signed-in student's completed
 * enrollment. Body: `{ enrollmentId }` (or `{ courseId }`). Idempotent.
 */
export async function POST(request: Request) {
  const auth = requireAuth(request, ['student']);
  if (auth.error) return auth.error;
  const studentId = auth.user.id;
  if (!isValidObjectId(studentId)) return fail(401, 'Authentication required');

  const body = await request.json().catch(() => null);
  const { enrollmentId, courseId } = (body ?? {}) as Record<string, unknown>;
  const byEnrollment = typeof enrollmentId === 'string' && enrollmentId.length > 0;
  if (byEnrollment ? !isValidObjectId(enrollmentId) : typeof courseId !== 'string' || !isValidObjectId(courseId)) {
    return fail(400, 'A valid enrollment or course id is required');
  }

  try {
    await connectDB();

    const enrollment = (await Enrollment.findOne(
      byEnrollment ? { _id: enrollmentId, student: studentId } : { course: courseId, student: studentId },
    )) as EnrollmentDoc | null;
    if (!enrollment) return fail(404, 'Enrollment not found');

    const course = await Course.findById(enrollment.course).select('quizzes._id').lean<CourseShape | null>();
    if (!course) return fail(404, 'Course not found');
    if (await restoreQuizPass(enrollment, course)) await enrollment.save();

    const certificate = await createCertificate(enrollment);
    if (!certificate) {
      return fail(409, 'Finish every lesson and pass the quiz to earn this certificate');
    }

    return NextResponse.json({ success: true, message: 'Certificate ready', certificate });
  } catch (error) {
    console.error('Certificate generation error:', error instanceof Error ? error.message : error);
    return fail(500, 'Failed to generate certificate');
  }
}
