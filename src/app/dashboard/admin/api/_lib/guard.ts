import type { NextResponse } from 'next/server';
import connectDB from '@/app/lib/db';
import { requireAuth, type AuthUser } from '@/app/lib/auth';
import User from '@/app/model/User';
import { fail, parseObjectId } from './respond';

type AdminAuth = { user: AuthUser; error?: undefined } | { user?: undefined; error: NextResponse };

/**
 * requireAuth(request, ['admin']) plus a database check that the account
 * still exists and is still an admin — tokens live for days, and a demoted or
 * deleted admin must lose access immediately.
 */
export async function requireAdmin(request: Request): Promise<AdminAuth> {
  const auth = requireAuth(request, ['admin']);
  if (auth.error) return auth;

  const id = parseObjectId(auth.user.id);
  if (!id) return { error: fail(401, 'Authentication required') };

  try {
    await connectDB();
    const stillAdmin = await User.exists({ _id: id, role: 'admin' });
    if (!stillAdmin) {
      return { error: fail(403, 'Your admin access has been removed. Please sign in again.') };
    }
  } catch (error) {
    console.error('Admin guard:', error instanceof Error ? error.message : error);
    return { error: fail(500, 'Could not verify your access. Please try again.') };
  }

  return { user: { ...auth.user, id } };
}
