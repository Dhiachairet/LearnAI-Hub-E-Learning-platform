import { isValidObjectId } from 'mongoose';
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';

// Small helpers shared by the admin API route handlers.

/** Error JSON in the shape every client reads: `{ success, error, message }`. */
export function fail(status: number, message: string) {
  return NextResponse.json({ success: false, error: message, message }, { status });
}

/** Parses a JSON body; returns null when the body is missing or malformed. */
export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await request.json();
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * Maps database errors to HTTP responses: validation and cast errors are the
 * caller's fault (400), duplicate keys are conflicts (409), the rest are 500s.
 */
export function dbError(
  error: unknown,
  fallback: string,
  context: string,
  duplicateMessage = 'That record already exists',
) {
  const err = error as { name?: string; code?: number; message?: string } | null;
  if (err?.name === 'ValidationError') {
    return fail(400, err.message?.replace(/^.*validation failed:\s*/i, '') || 'Some fields are invalid');
  }
  if (err?.name === 'CastError') {
    return fail(400, 'One of the values has the wrong format');
  }
  if (err?.code === 11000) {
    return fail(409, duplicateMessage);
  }
  console.error(`${context}:`, err?.message ?? error);
  return fail(500, fallback);
}

/** Refreshes cached public pages after the catalogue changed. */
export function revalidateCatalogue(courseId?: string) {
  try {
    revalidatePath('/');
    revalidatePath('/courses');
    if (courseId) revalidatePath(`/courses/${courseId}`);
  } catch {
    /* revalidation is best effort */
  }
}

/**
 * A 24-hex ObjectId in canonical lowercase form, or null. Stricter than
 * mongoose's isValidObjectId (which also accepts any 12-character string),
 * so ids can be compared safely with the token's user id.
 */
export function parseObjectId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const id = value.trim().toLowerCase();
  return /^[a-f0-9]{24}$/.test(id) && isValidObjectId(id) ? id : null;
}

export const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normaliseEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return EMAIL_RE.test(email) && email.length <= 254 ? email : null;
}

export function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
