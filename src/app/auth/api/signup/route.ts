import { NextResponse } from 'next/server';
import connectDB from '../../../lib/db';
import { signToken } from '../../../lib/auth';
import User, { EDUCATION_LEVELS, EXPERTISE_AREAS, findUserByEmail, normalizeEmail } from '../../../model/User';

const SELF_SERVICE_ROLES = ['student', 'instructor'] as const;
type SelfServiceRole = (typeof SELF_SERVICE_ROLES)[number];

const MIN_PASSWORD = 8;
const MAX_PASSWORD = 72; // bcrypt ignores anything longer

function fail(status: number, message: string) {
  return NextResponse.json({ success: false, error: message, message }, { status });
}

function isDuplicateKeyError(error: unknown) {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 11000;
}

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return fail(400, 'Invalid request body');
    }

    const { email: rawEmail, name: rawName, password, role, educationLevel, expertiseArea } = (body ?? {}) as Record<
      string,
      unknown
    >;

    if (typeof rawEmail !== 'string' || typeof rawName !== 'string' || typeof password !== 'string') {
      return fail(400, 'Missing required fields: email, password, and name are required');
    }

    const name = rawName.trim().replace(/\s+/g, ' ');
    if (!name || name.length > 80) {
      return fail(400, 'Enter your name (up to 80 characters)');
    }
    const email = normalizeEmail(rawEmail);
    if (!email) {
      return fail(400, 'Enter a valid email address');
    }
    if (password.length < MIN_PASSWORD) {
      return fail(400, `Use at least ${MIN_PASSWORD} characters for your password`);
    }
    if (new TextEncoder().encode(password).length > MAX_PASSWORD) {
      return fail(400, `Use at most ${MAX_PASSWORD} characters for your password`);
    }

    // Role is optional here (the usual flow picks it on /auth/select-role),
    // but when sent it must be a self-service role.
    let chosenRole: SelfServiceRole | '' = '';
    if (role !== undefined && role !== null && role !== '') {
      if (!SELF_SERVICE_ROLES.includes(role as SelfServiceRole)) {
        return fail(400, 'Invalid role');
      }
      chosenRole = role as SelfServiceRole;
    }

    await connectDB();

    if (await findUserByEmail(email)) {
      return fail(409, 'An account with this email already exists. Try signing in instead.');
    }

    const user = new User({
      email,
      name,
      password, // hashed by the pre-save hook
      role: chosenRole,
      educationLevel:
        chosenRole === 'student' && EDUCATION_LEVELS.includes(educationLevel as (typeof EDUCATION_LEVELS)[number])
          ? educationLevel
          : undefined,
      expertiseArea:
        chosenRole === 'instructor' && Array.isArray(expertiseArea)
          ? expertiseArea.filter((area): area is string => EXPERTISE_AREAS.includes(area))
          : [],
    });

    try {
      await user.save();
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        return fail(409, 'An account with this email already exists. Try signing in instead.');
      }
      throw error;
    }

    const base = { id: user._id.toString(), name: user.name, email: user.email };

    if (!chosenRole) {
      const token = signToken({ ...base, role: '', needsRoleSelection: true }, '1h');
      return NextResponse.json(
        {
          success: true,
          message: 'Account created. Choose your role to continue.',
          token,
          role: '',
          needsRoleSelection: true,
        },
        { status: 201 },
      );
    }

    const token = signToken({ ...base, role: chosenRole }, '7d');
    return NextResponse.json(
      { success: true, message: 'Account created', token, role: chosenRole, needsRoleSelection: false },
      { status: 201 },
    );
  } catch (error) {
    console.error('Sign-up failed:', error instanceof Error ? error.message : error);
    return fail(500, 'We couldn’t create your account right now. Please try again.');
  }
}
