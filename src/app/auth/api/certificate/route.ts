import { NextResponse } from 'next/server';
import { isValidObjectId } from 'mongoose';
import connectDB from '@/app/lib/db';
import { requireAuth } from '@/app/lib/auth';
import { findUserCertificates } from '@/app/lib/certificates';

export const dynamic = 'force-dynamic';

function fail(status: number, message: string) {
  return NextResponse.json({ success: false, error: message, message }, { status });
}

/**
 * The signed-in user's certificates. With `?courseId=` or `?enrollmentId=`
 * returns `{ certificate }` (or null); without a filter returns all of the
 * user's certificates as `{ certificates }`. Never returns anyone else's.
 */
export async function GET(request: Request) {
  const auth = requireAuth(request);
  if (auth.error) return auth.error;
  const userId = auth.user.id;
  if (!isValidObjectId(userId)) return fail(401, 'Authentication required');

  const params = new URL(request.url).searchParams;
  const courseId = params.get('courseId') ?? undefined;
  const enrollmentId = params.get('enrollmentId') ?? undefined;
  if ((courseId && !isValidObjectId(courseId)) || (enrollmentId && !isValidObjectId(enrollmentId))) {
    return fail(400, 'Invalid course or enrollment id');
  }

  try {
    await connectDB();
    const certificates = await findUserCertificates(userId, { courseId, enrollmentId });
    const filtered = Boolean(courseId || enrollmentId);
    return NextResponse.json({
      success: true,
      ...(filtered ? { certificate: certificates[0] ?? null } : {}),
      certificates,
    });
  } catch (error) {
    console.error('Fetch certificates error:', error instanceof Error ? error.message : error);
    return fail(500, 'Failed to fetch certificates');
  }
}
