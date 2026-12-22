import { useEffect, useState } from 'react';
import { jwtDecode } from 'jwt-decode';

// Client-side session helpers. The JWT lives in localStorage under "token"
// and is sent to API routes as `Authorization: Bearer <token>`.

export type SessionRole = 'student' | 'instructor' | 'admin' | '';

export interface SessionUser {
  id: string;
  name?: string;
  email?: string;
  role?: SessionRole;
  exp?: number;
  needsRoleSelection?: boolean;
}

const TOKEN_KEY = 'token';
const SESSION_EVENT = 'learnai:session';

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string) {
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* storage unavailable */
  }
  window.dispatchEvent(new Event(SESSION_EVENT));
}

export function clearToken() {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable */
  }
  window.dispatchEvent(new Event(SESSION_EVENT));
}

/** Decodes the stored token. Expired or malformed tokens are cleared. */
export function getSessionUser(): SessionUser | null {
  const token = getToken();
  if (!token) return null;
  try {
    const decoded = jwtDecode<SessionUser & { _id?: string; userId?: string }>(token);
    // Tokens without an expiry (issued by an old version of the app) are not accepted.
    if (typeof decoded.exp !== 'number' || Date.now() >= decoded.exp * 1000) {
      clearToken();
      return null;
    }
    const id = decoded.id ?? decoded._id ?? decoded.userId;
    if (!id) return null;
    return { ...decoded, id: String(id) };
  } catch {
    clearToken();
    return null;
  }
}

/**
 * fetch() that adds the Bearer token when one is stored. If the server
 * rejects that token (401), it is cleared, so the app treats the user as
 * signed out instead of bouncing between pages with a dead session.
 */
export async function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = getToken();
  const sendsStoredToken = Boolean(token) && !headers.has('Authorization');
  if (sendsStoredToken) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const response = await fetch(input, { ...init, headers });
  if (response.status === 401 && sendsStoredToken && getToken() === token) {
    clearToken();
  }
  return response;
}

export function dashboardPathFor(role?: SessionRole | string | null): string {
  switch (role) {
    case 'instructor':
      return '/dashboard/instructor';
    case 'admin':
      return '/dashboard/admin';
    case 'student':
      return '/dashboard/student';
    default:
      return '/';
  }
}

export function logout(redirectTo = '/auth/signin') {
  clearToken();
  window.location.href = redirectTo;
}

/**
 * Current user from localStorage. `ready` is false until the first client
 * render has read storage, so layouts can avoid flashing the logged-out UI.
 */
export function useSession(): { user: SessionUser | null; ready: boolean } {
  const [state, setState] = useState<{ user: SessionUser | null; ready: boolean }>({
    user: null,
    ready: false,
  });

  useEffect(() => {
    const read = () => setState({ user: getSessionUser(), ready: true });
    read();
    window.addEventListener('storage', read);
    window.addEventListener(SESSION_EVENT, read);
    return () => {
      window.removeEventListener('storage', read);
      window.removeEventListener(SESSION_EVENT, read);
    };
  }, []);

  return state;
}
