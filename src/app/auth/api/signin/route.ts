import { NextResponse } from 'next/server';
import connectDB from '../../../lib/db';
import { signToken } from '../../../lib/auth';
import { findUserByEmail, isGoogleOnlyAccount } from '../../../model/User';

const ROLES = ['student', 'instructor', 'admin'];

function fail(status: number, message: string) {
  return NextResponse.json({ success: false, error: message, message }, { status });
}

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return fail(400, 'Invalid request body');
    }

    const { email: rawEmail, password } = (body ?? {}) as Record<string, unknown>;
    if (typeof rawEmail !== 'string' || typeof password !== 'string' || !rawEmail.trim() || !password) {
      return fail(400, 'Enter your email and password');
    }
    // No format check here: accounts created by older versions may have emails
    // the stricter sign-up pattern rejects (e.g. "test@localhost").
    const email = rawEmail.trim().toLowerCase();
    if (email.length > 254 || password.length > 256) {
      return fail(401, 'Invalid email or password');
    }

    await connectDB();
    const user = await findUserByEmail(email);
    if (!user) {
      return fail(401, 'Invalid email or password');
    }
    if (isGoogleOnlyAccount(user)) {
      return fail(401, 'This account uses Google sign-in. Choose “Continue with Google” instead.');
    }
    if (!(await user.comparePassword(password))) {
      return fail(401, 'Invalid email or password');
    }

    const base = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
    };

    // Accounts without a role get a short-lived token that only the
    // update-role endpoint accepts.
    if (!ROLES.includes(user.role)) {
      const token = signToken({ ...base, role: '', needsRoleSelection: true }, '1h');
      return NextResponse.json({
        success: true,
        message: 'Please choose your role to continue',
        token,
        role: '',
        needsRoleSelection: true,
      });
    }

    const token = signToken({ ...base, role: user.role }, '7d');
    return NextResponse.json({
      success: true,
      message: 'Sign-in successful',
      token,
      role: user.role,
      needsRoleSelection: false,
    });
  } catch (error) {
    console.error('Sign-in failed:', error instanceof Error ? error.message : error);
    return fail(500, 'We couldn’t sign you in right now. Please try again.');
  }
}
