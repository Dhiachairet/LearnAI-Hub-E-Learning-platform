import jwt, { type JwtPayload, type SignOptions } from 'jsonwebtoken';
import { NextResponse } from 'next/server';

// Server-only helpers for issuing and checking the JWTs the app stores in
// localStorage and sends as `Authorization: Bearer <token>`.

export type Role = 'student' | 'instructor' | 'admin';

export interface AuthUser {
  id: string;
  name?: string;
  email?: string;
  role?: Role | '';
  /** Short-lived token issued to users who still have to pick a role. */
  needsRoleSelection?: boolean;
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not set');
  }
  return secret;
}

export function signToken(
  payload: Record<string, unknown>,
  expiresIn: SignOptions['expiresIn'] = '7d',
): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn, algorithm: 'HS256' });
}

/** Verifies signature and expiry. Returns null for any invalid token. */
export function verifyToken(token: string): AuthUser | null {
  try {
    const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] }) as JwtPayload;
    // Old versions of the app issued tokens without an expiry; never accept those.
    if (typeof decoded.exp !== 'number') return null;
    const id = decoded.id ?? decoded._id ?? decoded.userId;
    if (!id) return null;
    return {
      id: String(id),
      name: decoded.name,
      email: decoded.email,
      role: decoded.role,
      needsRoleSelection: Boolean(decoded.needsRoleSelection),
    };
  } catch {
    return null;
  }
}

export function getBearerToken(request: Request): string | null {
  const header = request.headers.get('authorization') ?? request.headers.get('Authorization');
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null;
  return token.trim();
}

/** The verified user behind the request, or null. Never throws. */
export function getAuthUser(request: Request): AuthUser | null {
  const token = getBearerToken(request);
  return token ? verifyToken(token) : null;
}

type AuthResult =
  | { user: AuthUser; error?: undefined }
  | { user?: undefined; error: NextResponse };

/**
 * Use at the top of a route handler:
 *
 *   const auth = requireAuth(request, ['admin']);
 *   if (auth.error) return auth.error;
 *   const { user } = auth;
 *
 * Returns 401 without a valid token and 403 for the wrong role. Temporary
 * role-selection tokens are rejected unless `allowRoleSelection` is set.
 */
export function requireAuth(
  request: Request,
  roles?: Role[],
  options: { allowRoleSelection?: boolean } = {},
): AuthResult {
  const user = getAuthUser(request);
  if (!user) {
    return {
      error: NextResponse.json(
        { success: false, error: 'Authentication required', message: 'Authentication required' },
        { status: 401 },
      ),
    };
  }

  if (user.needsRoleSelection && !options.allowRoleSelection) {
    return {
      error: NextResponse.json(
        { success: false, error: 'Please choose a role first', message: 'Please choose a role first' },
        { status: 403 },
      ),
    };
  }

  if (roles && (!user.role || !roles.includes(user.role))) {
    return {
      error: NextResponse.json(
        { success: false, error: 'You do not have access to this resource', message: 'You do not have access to this resource' },
        { status: 403 },
      ),
    };
  }

  return { user };
}
