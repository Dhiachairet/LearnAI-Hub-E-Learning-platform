import { NextResponse, type NextRequest } from 'next/server';
import connectDB from '../../../../lib/db';
import { signToken } from '../../../../lib/auth';
import User, { GOOGLE_PASSWORD_SENTINEL, findUserByEmail, normalizeEmail } from '../../../../model/User';

/** Must match GOOGLE_STATE_COOKIE in src/app/auth/signin/_components/auth-client.ts */
const STATE_COOKIE = 'learnai_g_state';
const STATE_COOKIE_PATH = '/api/auth/google';
const ROLES = ['student', 'instructor', 'admin'];

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
}

interface GoogleUserInfo {
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

class GoogleAuthError extends Error {
  code: string;
  constructor(code: string, message = code) {
    super(message);
    this.code = code;
  }
}

/** Same value the client sends: `${window.location.origin}/api/auth/google/callback`. */
function redirectUriFor(request: NextRequest) {
  return `${new URL(request.url).origin}/api/auth/google/callback`;
}

function redirectTo(request: NextRequest, path: string, fragment?: Record<string, string>) {
  const url = new URL(path, request.url);
  if (fragment) url.hash = new URLSearchParams(fragment).toString();
  const response = NextResponse.redirect(url, 303);
  response.cookies.set(STATE_COOKIE, '', { path: STATE_COOKIE_PATH, maxAge: 0 });
  return response;
}

async function exchangeCode(code: string, redirectUri: string): Promise<string> {
  const clientId = process.env.GOOGLE_CLIENT_ID ?? process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new GoogleAuthError('google_unavailable', 'GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET are not set');
  }

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
    cache: 'no-store',
  });
  const data = (await response.json().catch(() => ({}))) as GoogleTokenResponse;
  if (!response.ok || !data.access_token) {
    throw new GoogleAuthError('google_auth_failed', `Token exchange failed (${response.status} ${data.error ?? ''})`);
  }
  return data.access_token;
}

async function fetchProfile(accessToken: string): Promise<GoogleUserInfo> {
  const response = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new GoogleAuthError('google_auth_failed', `Userinfo request failed (${response.status})`);
  }
  return (await response.json()) as GoogleUserInfo;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  if (searchParams.get('error')) {
    return redirectTo(request, '/auth/signin?error=google_cancelled');
  }

  const code = searchParams.get('code');
  if (!code) {
    return redirectTo(request, '/auth/signin?error=no_code');
  }

  // The state must match the cookie set by the page that started the flow.
  const state = searchParams.get('state');
  const expectedState = request.cookies.get(STATE_COOKIE)?.value;
  if (!state || !expectedState || state !== expectedState) {
    return redirectTo(request, '/auth/signin?error=google_state');
  }

  try {
    const accessToken = await exchangeCode(code, redirectUriFor(request));
    const profile = await fetchProfile(accessToken);

    const email = normalizeEmail(profile.email);
    if (!email || profile.email_verified !== true) {
      throw new GoogleAuthError('google_email', 'Google account has no verified email');
    }

    await connectDB();

    let user = await findUserByEmail(email);
    if (!user) {
      const name = (typeof profile.name === 'string' && profile.name.trim()) || email.split('@')[0];
      user = new User({
        name: name.slice(0, 80),
        email,
        image: typeof profile.picture === 'string' ? profile.picture : undefined,
        password: GOOGLE_PASSWORD_SENTINEL,
        role: '',
      });
      await user.save();
    }

    const base = { id: user._id.toString(), name: user.name, email: user.email };

    if (ROLES.includes(user.role)) {
      const token = signToken({ ...base, role: user.role }, '7d');
      return redirectTo(request, '/auth/complete', { token });
    }

    const tempToken = signToken({ ...base, role: '', needsRoleSelection: true }, '1h');
    return redirectTo(request, '/auth/select-role', { token: tempToken });
  } catch (error) {
    const code = error instanceof GoogleAuthError ? error.code : 'google_auth_failed';
    console.error('Google sign-in failed:', error instanceof Error ? error.message : error);
    return redirectTo(request, `/auth/signin?error=${code}`);
  }
}
