import { upload } from '@vercel/blob/client';
import { getToken } from './session';

// Browser-side upload for course thumbnails and materials.
//
// GET /dashboard/instructor/api/upload says which storage is available:
//   - "blob":  Vercel Blob is configured (BLOB_READ_WRITE_TOKEN). The file
//              goes straight from the browser to Blob storage, so Vercel's
//              4.5 MB function body limit does not apply.
//   - "local": local development without Blob; the file is POSTed to the
//              route and written to public/uploads.
//   - "unavailable": deployed without Blob storage; `message` explains why.

import { UPLOAD_RULES, type UploadKind } from './upload-rules';

export { UPLOAD_RULES, type UploadKind };

export interface UploadedFile {
  url: string;
  name: string;
  size: number;
  contentType: string;
}

function safeName(name: string) {
  return name.replace(/[^a-zA-Z0-9.-]/g, '_').slice(-80) || 'file';
}

export async function uploadCourseFile(
  file: File,
  kind: UploadKind,
  onProgress?: (percentage: number) => void,
): Promise<UploadedFile> {
  const rules = UPLOAD_RULES[kind];
  if (!rules.types.includes(file.type)) {
    throw new Error(`Unsupported file type. Use ${rules.label}.`);
  }
  if (file.size > rules.maxBytes) {
    throw new Error(`File is too large. Use ${rules.label}.`);
  }

  const token = getToken();
  if (!token) throw new Error('Please sign in again to upload files.');
  const authHeader = { Authorization: `Bearer ${token}` };

  const modeRes = await fetch('/dashboard/instructor/api/upload', { headers: authHeader });
  const modeData = await modeRes.json().catch(() => ({}));
  if (!modeRes.ok) {
    throw new Error(modeData.error || modeData.message || 'Upload is not available right now.');
  }

  if (modeData.mode === 'blob') {
    const blob = await upload(`courses/${kind}/${Date.now()}-${safeName(file.name)}`, file, {
      access: 'public',
      handleUploadUrl: '/dashboard/instructor/api/upload/blob',
      headers: authHeader,
      clientPayload: kind,
      contentType: file.type,
      multipart: file.size > 5 * 1024 * 1024,
      onUploadProgress: (event) => onProgress?.(event.percentage),
    });
    onProgress?.(100);
    return { url: blob.url, name: file.name, size: file.size, contentType: blob.contentType || file.type };
  }

  if (modeData.mode === 'local') {
    const form = new FormData();
    form.append('file', file);
    form.append('type', kind);
    const res = await fetch('/dashboard/instructor/api/upload', {
      method: 'POST',
      headers: authHeader,
      body: form,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.url) {
      throw new Error(data.error || data.message || `Upload failed (${res.status})`);
    }
    onProgress?.(100);
    return { url: data.url, name: file.name, size: file.size, contentType: file.type };
  }

  throw new Error(modeData.message || 'File storage is not configured for this deployment.');
}
