import { NextResponse } from 'next/server';
import { isValidObjectId } from 'mongoose';
import connectDB from '@/app/lib/db';
import { requireAuth } from '@/app/lib/auth';
import {
  applyProgress,
  createCertificate,
  serializeEnrollment,
  type CertificateDTO,
  type CourseShape,
  type EnrollmentDoc,
} from '@/app/lib/certificates';
import Course from '@/app/model/Course';
import Enrollment from '@/app/model/Enrollment';

function fail(status: number, message: string) {
  return NextResponse.json({ success: false, error: message, message }, { status });
}

/**
 * Marks one material of the student's course as done. Body:
 * `{ courseId | enrollmentId, materialId }`. Completes courses without a quiz
 * once every current material is done (and issues the certificate).
 */
export async function POST(request: Request) {
  const auth = requireAuth(request, ['student']);
  if (auth.error) return auth.error;
  const studentId = auth.user.id;
  if (!isValidObjectId(studentId)) return fail(401, 'Authentication required');

  const body = await request.json().catch(() => null);
  const { enrollmentId, courseId, materialId } = (body ?? {}) as Record<string, unknown>;

  if (typeof materialId !== 'string' || !materialId) return fail(400, 'A material id is required');
  const byEnrollment = typeof enrollmentId === 'string' && enrollmentId.length > 0;
  if (byEnrollment ? !isValidObjectId(enrollmentId) : typeof courseId !== 'string' || !isValidObjectId(courseId)) {
    return fail(400, 'A valid course or enrollment id is required');
  }

  try {
    await connectDB();

    const enrollment = (await Enrollment.findOne(
      byEnrollment ? { _id: enrollmentId, student: studentId } : { course: courseId, student: studentId },
    )) as EnrollmentDoc | null;
    if (!enrollment) return fail(404, 'Enrollment not found');

    const course = await Course.findById(enrollment.course)
      .select('materials._id quizzes._id')
      .lean<CourseShape | null>();
    if (!course) return fail(404, 'Course not found');

    const belongsToCourse = (course.materials ?? []).some((m) => String(m._id) === materialId);
    if (!belongsToCourse) return fail(400, 'This material is not part of the course');

    const alreadyDone = enrollment.completedMaterials.some((m) => String(m.materialId) === materialId);
    if (!alreadyDone) {
      enrollment.completedMaterials.push({ materialId, completedAt: new Date() });
    }

    const { justCompleted, done, total } = applyProgress(enrollment, course);
    enrollment.lastAccessed = new Date();
    await enrollment.save();

    let certificate: CertificateDTO | null = null;
    if (enrollment.completed) {
      certificate = await createCertificate(enrollment).catch((error) => {
        console.error('Certificate creation failed:', error instanceof Error ? error.message : error);
        return null;
      });
    }

    return NextResponse.json({
      success: true,
      enrollment: serializeEnrollment(enrollment),
      completedCount: done,
      totalMaterials: total,
      alreadyCompleted: alreadyDone,
      courseCompleted: justCompleted,
      certificate,
      message: justCompleted ? 'Course completed' : 'Material marked as completed',
    });
  } catch (error) {
    console.error('Error completing material:', error instanceof Error ? error.message : error);
    return fail(500, 'Failed to mark material as completed');
  }
}
