import { NextResponse } from 'next/server';
import { isValidObjectId } from 'mongoose';
import connectDB from '@/app/lib/db';
import { requireAuth } from '@/app/lib/auth';
import { serializeEnrollment, type EnrollmentDoc } from '@/app/lib/certificates';
import Course from '@/app/model/Course';
import Enrollment from '@/app/model/Enrollment';
import User from '@/app/model/User';

function fail(status: number, message: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ success: false, error: message, message, ...extra }, { status });
}

/** Enrols the signed-in student in an approved course. */
export async function POST(request: Request) {
  const auth = requireAuth(request, ['student']);
  if (auth.error) return auth.error;
  const studentId = auth.user.id;
  if (!isValidObjectId(studentId)) return fail(401, 'Authentication required');

  const body = await request.json().catch(() => null);
  const courseId = body?.courseId;
  if (typeof courseId !== 'string' || !isValidObjectId(courseId)) {
    return fail(400, 'A valid course id is required');
  }

  try {
    await connectDB();

    const course = await Course.exists({ _id: courseId, status: 'approved' });
    if (!course) return fail(404, 'Course not found');

    const existing = await Enrollment.findOne({ student: studentId, course: courseId });
    if (existing) {
      return fail(409, 'You are already enrolled in this course', {
        enrollment: serializeEnrollment(existing as EnrollmentDoc),
      });
    }

    let enrollment: EnrollmentDoc;
    try {
      enrollment = (await Enrollment.create({ student: studentId, course: courseId })) as EnrollmentDoc;
    } catch (error) {
      if ((error as { code?: number })?.code === 11000) {
        return fail(409, 'You are already enrolled in this course');
      }
      throw error;
    }

    await Promise.all([
      Course.updateOne({ _id: courseId }, { $addToSet: { students: studentId } }),
      User.updateOne(
        { _id: studentId, 'enrolledCourses.course': { $ne: courseId } },
        { $push: { enrolledCourses: { course: courseId, enrolledAt: new Date() } } },
      ),
    ]);

    return NextResponse.json(
      { success: true, enrollment: serializeEnrollment(enrollment), message: 'Successfully enrolled in course' },
      { status: 201 },
    );
  } catch (error) {
    console.error('Enrollment error:', error instanceof Error ? error.message : error);
    return fail(500, 'Failed to enroll in course');
  }
}
