import { NextResponse } from 'next/server';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import { randomBytes } from 'crypto';
import { requireAuth } from '../../../../lib/auth';
import {
  EXTENSION_FOR_TYPE,
  STORAGE_NOT_CONFIGURED,
  UPLOAD_LIMITS,
  getUploadMode,
  isUploadKind,
  sniffContentType,
  uploadError,
} from './rules';

// GET tells the client which storage to use (see src/app/lib/upload-client.ts).
// POST is the local-development fallback that writes into public/uploads.
// On Vercel the filesystem is read-only, so uploads go through ./blob instead.

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const auth = requireAuth(request, ['instructor', 'admin']);
  if (auth.error) return auth.error;
  return NextResponse.json({ success: true, ...getUploadMode() });
}

export async function POST(request: Request) {
  const auth = requireAuth(request, ['instructor', 'admin']);
  if (auth.error) return auth.error;

  if (getUploadMode().mode !== 'local') return uploadError(STORAGE_NOT_CONFIGURED, 503);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return uploadError('Send the file as multipart form data', 400);
  }

  const kind = form.get('type');
  if (!isUploadKind(kind)) return uploadError('Upload type must be "image" or "pdf"', 400);
  const rules = UPLOAD_LIMITS[kind];

  const file = form.get('file');
  if (!file || typeof file === 'string') return uploadError('No file provided', 400);
  if (file.size === 0) return uploadError('The file is empty', 400);
  if (file.size > rules.maxBytes) return uploadError(`File is too large. Use ${rules.label}.`, 413);

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    // Trust the bytes, not the browser-supplied MIME type or file name.
    const contentType = sniffContentType(buffer.subarray(0, 2048));
    if (!contentType || !rules.types.includes(contentType)) {
      return uploadError(`Unsupported file type. Use ${rules.label}.`, 415);
    }

    const filename = `${Date.now()}-${randomBytes(6).toString('hex')}.${EXTENSION_FOR_TYPE[contentType]}`;
    const dir = join(process.cwd(), 'public', 'uploads');
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, filename), buffer);

    return NextResponse.json({
      success: true,
      message: 'File uploaded successfully',
      url: `/uploads/${filename}`,
      filename,
      size: buffer.length,
      type: contentType,
    });
  } catch (error) {
    console.error('Local upload failed:', error instanceof Error ? error.message : error);
    return uploadError('Failed to upload file. Please try again.', 500);
  }
}
