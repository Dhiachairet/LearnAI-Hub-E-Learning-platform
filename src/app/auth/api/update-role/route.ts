import { NextResponse } from 'next/server';
import { isValidObjectId } from 'mongoose';
import connectDB from '../../../lib/db';
import { requireAuth, signToken } from '../../../lib/auth';
import User, { EDUCATION_LEVELS, EXPERTISE_AREAS } from '../../../model/User';

const SELF_SERVICE_ROLES = ['student', 'instructor'] as const;
type SelfServiceRole = (typeof SELF_SERVICE_ROLES)[number];

const DASHBOARD: Record<string, string> = {
  student: '/dashboard/student',
  instructor: '/dashboard/instructor',
  admin: '/dashboard/admin',
};

function fail(status: number, message: string) {
  return NextResponse.json({ success: false, error: message, message }, { status });
}

function sessionFor(user: { _id: { toString(): string }; name?: string; email?: string; role: string }) {
  const token = signToken({ id: user._id.toString(), name: user.name, email: user.email, role: user.role }, '7d');
  return {
    token,
    redirect: DASHBOARD[user.role] ?? '/',
    user: { id: user._id.toString(), name: user.name, email: user.email, role: user.role },
  };
}

/**
 * Sets the role of a user who signed up without one. Accepts the temporary
 * role-selection token (and legacy role-less tokens). A role that is already
 * set is never changed; a temporary token just gets a session for it.
 */
export async function POST(request: Request) {
  const auth = requireAuth(request, undefined, { allowRoleSelection: true });
  if (auth.error) return auth.error;

  // A full session already has its role. Refusing it here keeps this endpoint
  // from re-issuing 7-day tokens indefinitely for any valid token.
  if (!auth.user.needsRoleSelection && auth.user.role) {
    return fail(409, 'Your role is already set');
  }

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return fail(400, 'Invalid request body');
    }

    const { role, educationLevel, expertiseArea } = (body ?? {}) as Record<string, unknown>;
    if (!SELF_SERVICE_ROLES.includes(role as SelfServiceRole)) {
      return fail(400, 'Choose either student or instructor');
    }
    const chosenRole = role as SelfServiceRole;

    if (!isValidObjectId(auth.user.id)) {
      return fail(401, 'Your session is invalid. Please sign in again.');
    }

    await connectDB();

    const update: Record<string, unknown> = { role: chosenRole };
    if (chosenRole === 'student') {
      update.educationLevel = EDUCATION_LEVELS.includes(educationLevel as (typeof EDUCATION_LEVELS)[number])
        ? educationLevel
        : '';
    } else {
      update.expertiseArea = Array.isArray(expertiseArea)
        ? [...new Set(expertiseArea.filter((area): area is string => EXPERTISE_AREAS.includes(area)))]
        : [];
    }

    // Only fills an empty role, so a stale or replayed token can't switch roles.
    const updated = await User.findOneAndUpdate(
      { _id: auth.user.id, role: { $in: ['', null] } },
      { $set: update },
      { new: true },
    );

    if (updated) {
      return NextResponse.json({ success: true, message: 'Role updated successfully', ...sessionFor(updated) });
    }

    const existing = await User.findById(auth.user.id);
    if (!existing) {
      return fail(404, 'We couldn’t find your account. Please sign up again.');
    }
    return NextResponse.json({
      success: true,
      message: 'Your role is already set',
      alreadySet: true,
      ...sessionFor(existing),
    });
  } catch (error) {
    console.error('Role update failed:', error instanceof Error ? error.message : error);
    return fail(500, 'We couldn’t save your role right now. Please try again.');
  }
}
