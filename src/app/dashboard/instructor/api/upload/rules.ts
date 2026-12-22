import { NextResponse } from 'next/server';
import { UPLOAD_RULES, type UploadKind } from '@/app/lib/upload-rules';

// Server-side upload helpers shared by the local (route.ts) and Vercel Blob
// (blob/route.ts) handlers. The limits come from the same module the browser
// uploader uses, so client and server can't drift apart.

export type { UploadKind };

export const UPLOAD_LIMITS = UPLOAD_RULES;

export const EXTENSION_FOR_TYPE: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'application/pdf': 'pdf',
};

export const STORAGE_NOT_CONFIGURED =
  'File storage is not configured. Create a Vercel Blob store and connect it to this project (Storage → Blob), then redeploy.';

export type UploadMode = { mode: 'blob' } | { mode: 'local' } | { mode: 'unavailable'; message: string };

/**
 * Blob when a store is connected, local disk in development, otherwise
 * unavailable. Production servers (Vercel or `next start`) never use local
 * disk: files added to public/ after the build are not served there.
 */
export function getUploadMode(): UploadMode {
  if (process.env.BLOB_READ_WRITE_TOKEN) return { mode: 'blob' };
  if (process.env.NODE_ENV !== 'production' && !process.env.VERCEL) return { mode: 'local' };
  return { mode: 'unavailable', message: STORAGE_NOT_CONFIGURED };
}

export function isUploadKind(value: unknown): value is UploadKind {
  return value === 'image' || value === 'pdf';
}

export function uploadError(message: string, status: number) {
  return NextResponse.json({ success: false, error: message, message }, { status });
}

function startsWith(bytes: Uint8Array, signature: number[], offset = 0) {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((byte, i) => bytes[offset + i] === byte);
}

const ascii = (text: string) => Array.from(text, (c) => c.charCodeAt(0));

/** Content type from the file's magic bytes, or null when it isn't an allowed format. */
export function sniffContentType(bytes: Uint8Array): string | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(bytes, ascii('GIF87a')) || startsWith(bytes, ascii('GIF89a'))) return 'image/gif';
  if (startsWith(bytes, ascii('RIFF')) && startsWith(bytes, ascii('WEBP'), 8)) return 'image/webp';
  // PDF readers accept a header anywhere in the first 1 KB.
  const pdf = ascii('%PDF-');
  const window = Math.min(bytes.length - pdf.length, 1024);
  for (let i = 0; i <= window; i++) {
    if (startsWith(bytes, pdf, i)) return 'application/pdf';
  }
  return null;
}
