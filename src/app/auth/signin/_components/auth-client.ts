// Client-side helpers shared by the auth pages (sign in, sign up, role
// selection, Google completion) and RouteGuard.

/** Must match STATE_COOKIE in src/app/api/auth/google/callback/route.ts */
const GOOGLE_STATE_COOKIE = 'learnai_g_state';
const NEXT_KEY = 'learnai:next';
const NEXT_TTL_MS = 30 * 60 * 1000;

/**
 * A same-site relative path that is safe to redirect to after sign-in,
 * or null. Rejects absolute and protocol-relative URLs and auth pages.
 */
export function safeNext(value: string | null | undefined): string | null {
  if (!value || value.length > 512) return null;
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  if (/[\\\u0000-\u001f]/.test(value)) return null;
  // Resolve dot-segments and encodings first, so "/.//evil.com" can't become "//evil.com".
  let url: URL;
  try {
    url = new URL(value, 'http://next.invalid');
  } catch {
    return null;
  }
  if (url.origin !== 'http://next.invalid' || url.pathname.startsWith('//')) return null;
  const path = url.pathname + url.search + url.hash;
  if (path === '/auth' || path.startsWith('/auth/') || path.startsWith('/api/')) return null;
  return path;
}

/** Keeps the return-to path across redirects (Google, role selection). */
export function rememberNext(next: string | null) {
  try {
    if (next) {
      window.sessionStorage.setItem(NEXT_KEY, JSON.stringify({ path: next, at: Date.now() }));
    } else {
      window.sessionStorage.removeItem(NEXT_KEY);
    }
  } catch {
    /* storage unavailable */
  }
}

/** Returns (and forgets) the remembered return-to path, if still fresh. */
export function consumeNext(): string | null {
  try {
    const raw = window.sessionStorage.getItem(NEXT_KEY);
    window.sessionStorage.removeItem(NEXT_KEY);
    if (!raw) return null;
    const { path, at } = JSON.parse(raw) as { path?: string; at?: number };
    if (typeof at !== 'number' || Date.now() - at > NEXT_TTL_MS) return null;
    return safeNext(path);
  } catch {
    return null;
  }
}

/** Reads `#token=` from the URL and removes the fragment from history. */
export function takeHashToken(): string | null {
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash) return null;
  const token = new URLSearchParams(hash).get('token');
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  return token && token.split('.').length === 3 ? token : null;
}

export function withNext(path: string, next: string | null) {
  return next ? `${path}?next=${encodeURIComponent(next)}` : path;
}

function randomState() {
  const bytes = new Uint8Array(24);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function googleRedirectUri() {
  return `${window.location.origin}/api/auth/google/callback`;
}

/**
 * Sends the browser to Google's consent screen. A random `state` is kept in a
 * short-lived cookie scoped to the callback, which checks it (login CSRF).
 * Returns false when Google sign-in is not configured.
 */
export function startGoogleSignIn(next: string | null): boolean {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  if (!clientId) return false;

  const state = randomState();
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${GOOGLE_STATE_COOKIE}=${state}; Path=/api/auth/google; Max-Age=600; SameSite=Lax${secure}`;
  rememberNext(next);

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: googleRedirectUri(),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  return true;
}

// Only these codes are rendered from `?error=` / `?message=`; anything else is ignored.
const ERROR_TEXT: Record<string, string> = {
  no_code: 'Google didn’t send back a sign-in code. Please try again.',
  google_auth_failed: 'We couldn’t sign you in with Google. Please try again.',
  google_cancelled: 'Google sign-in was cancelled.',
  google_state: 'That Google sign-in link expired or was opened in another browser. Please try again.',
  google_email: 'Your Google account needs a verified email address to sign in.',
  google_unavailable: 'Google sign-in isn’t set up on this server yet. Use your email and password instead.',
  session_expired: 'Your session expired. Please sign in again.',
};

const MESSAGE_TEXT: Record<string, string> = {
  signed_out: 'You’ve been signed out.',
  account_created: 'Your account is ready. Sign in to continue.',
  role_saved: 'Your role is saved. Sign in to continue.',
};

export interface AuthParams {
  next: string | null;
  error: string | null;
  message: string | null;
}

/** Parses the auth page query string (read on the client after mount). */
export function readAuthParams(search: string): AuthParams {
  const params = new URLSearchParams(search);
  const error = params.get('error');
  const message = params.get('message');
  return {
    next: safeNext(params.get('next')),
    error: error && Object.hasOwn(ERROR_TEXT, error) ? ERROR_TEXT[error] : null,
    message: message && Object.hasOwn(MESSAGE_TEXT, message) ? MESSAGE_TEXT[message] : null,
  };
}

export const GOOGLE_NOT_CONFIGURED = ERROR_TEXT.google_unavailable;

/** Reads a JSON body without throwing on empty or non-JSON responses. */
export async function readJson(response: Response): Promise<Record<string, unknown>> {
  try {
    const data: unknown = await response.json();
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function apiMessage(data: Record<string, unknown>, fallback: string): string {
  const text = data.message ?? data.error;
  return typeof text === 'string' && text.trim() ? text : fallback;
}
