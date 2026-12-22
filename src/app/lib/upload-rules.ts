// Upload limits shared by the browser uploader (lib/upload-client.ts) and the
// upload API routes. Keep this module free of client-only imports.

export type UploadKind = 'image' | 'pdf';

export const UPLOAD_RULES: Record<UploadKind, { types: string[]; maxBytes: number; label: string }> = {
  image: {
    types: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
    maxBytes: 8 * 1024 * 1024,
    label: 'PNG, JPG, WebP or GIF up to 8 MB',
  },
  pdf: {
    types: ['application/pdf'],
    maxBytes: 25 * 1024 * 1024,
    label: 'PDF up to 25 MB',
  },
};
