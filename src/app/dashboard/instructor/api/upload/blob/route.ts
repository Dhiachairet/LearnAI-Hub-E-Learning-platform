import { NextResponse } from 'next/server';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { requireAuth } from '../../../../../lib/auth';
import { STORAGE_NOT_CONFIGURED, UPLOAD_LIMITS, isUploadKind, uploadError } from '../rules';

// Issues short-lived client tokens so the browser uploads straight to Vercel
// Blob (bypassing the 4.5 MB function body limit). The client saves the URL
// returned by upload(), so no onUploadCompleted callback is registered.

class UploadRejected extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

// Matches the pathname built by uploadCourseFile(): courses/<kind>/<timestamp>-<safe name>.
// No slashes and no leading dot, so the name can't leave its folder or be "." / "..".
const SAFE_SEGMENT = /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,119}$/;
const ACTIVE_CONTENT = /\.(html?|xhtml|svg|xml|js|mjs)$/i;

export async function POST(request: Request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return uploadError(STORAGE_NOT_CONFIGURED, 503);

  let body: HandleUploadBody;
  try {
    body = (await request.json()) as HandleUploadBody;
  } catch {
    return uploadError('Invalid upload request', 400);
  }

  try {
    const result = await handleUpload({
      request,
      body,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const auth = requireAuth(request, ['instructor', 'admin']);
        if (auth.error) throw new UploadRejected('Please sign in as an instructor to upload files', auth.error.status);

        if (!isUploadKind(clientPayload)) throw new UploadRejected('Upload type must be "image" or "pdf"', 400);
        const prefix = `courses/${clientPayload}/`;
        const name = pathname.startsWith(prefix) ? pathname.slice(prefix.length) : '';
        if (!SAFE_SEGMENT.test(name) || ACTIVE_CONTENT.test(name)) {
          throw new UploadRejected('Invalid file name', 400);
        }

        const rules = UPLOAD_LIMITS[clientPayload];
        return {
          allowedContentTypes: rules.types,
          maximumSizeInBytes: rules.maxBytes,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof UploadRejected) return uploadError(error.message, error.status);
    console.error('Blob upload token error:', error instanceof Error ? error.message : error);
    return uploadError('Could not start the upload. Please try again.', 400);
  }
}
