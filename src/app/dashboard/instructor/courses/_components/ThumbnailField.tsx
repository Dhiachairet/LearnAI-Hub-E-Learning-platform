'use client';

import { useEffect, useState } from 'react';
import { ArrowPathIcon, PhotoIcon, TrashIcon } from '@heroicons/react/24/outline';
import { CourseThumb } from '@/app/components/CourseThumb';
import { Button, FieldError, FieldHint } from '@/app/components/ui';
import { UPLOAD_RULES } from '@/app/lib/upload-client';
import { fileNameFromUrl } from './course-model';
import { FileDrop, FilePickButton, UploadProgress, useUploader } from './form-bits';

const ACCEPT = UPLOAD_RULES.image.types.join(',');

/**
 * Cover image picker: drop zone or file picker, live preview while the file
 * uploads, then replace / remove. `onChange` must use a functional update in
 * the parent so fields typed during the upload are kept.
 */
export function ThumbnailField({
  id,
  value,
  onChange,
  onUploadingChange,
  title,
  category,
  required,
  error,
}: {
  id: string;
  value: string;
  onChange: (url: string) => void;
  onUploadingChange: (uploading: boolean) => void;
  title: string;
  category: string;
  required: boolean;
  error?: string;
}) {
  const { uploading, progress, error: uploadError, clearError, upload } = useUploader();
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    onUploadingChange(uploading);
  }, [uploading, onUploadingChange]);

  // Revoke the local object URL once it is replaced or the field unmounts.
  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  const handleFile = async (file: File) => {
    setPreview(UPLOAD_RULES.image.types.includes(file.type) ? URL.createObjectURL(file) : null);
    const result = await upload(file, 'image');
    setPreview(null);
    if (result) onChange(result.url);
  };

  const shown = preview ?? value;
  const hint = `${UPLOAD_RULES.image.label}. ${
    required ? 'Needed to submit for review.' : 'Optional for drafts, needed when you submit for review.'
  }`;

  return (
    <div className="grid gap-4 sm:grid-cols-[minmax(0,240px)_minmax(0,1fr)] sm:items-start">
      <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-line">
        {/* keyed so a previously broken image doesn't keep the fallback after a replace */}
        <CourseThumb
          key={shown || 'empty'}
          src={shown || null}
          title={title.trim() || 'Untitled course'}
          category={category}
          sizes="240px"
          className="absolute inset-0"
        />
        {uploading && <div aria-hidden className="absolute inset-0 bg-card/45" />}
        {!shown && (
          <span className="eyebrow absolute bottom-2.5 right-2.5 rounded-full bg-card/90 px-2 py-1 text-[10px] text-muted">
            Preview
          </span>
        )}
      </div>

      <div className="min-w-0 space-y-3">
        {uploading ? (
          <UploadProgress progress={progress} label="Uploading cover image" />
        ) : value ? (
          <>
            <div className="min-w-0">
              <p className="eyebrow text-muted">Current image</p>
              <p className="mt-1 truncate text-sm text-ink-2" title={fileNameFromUrl(value)}>
                {fileNameFromUrl(value)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <FilePickButton
                accept={ACCEPT}
                onFile={handleFile}
                leading={<ArrowPathIcon className="h-4 w-4" strokeWidth={1.7} />}
              >
                Replace
              </FilePickButton>
              <Button
                variant="ghost"
                size="sm"
                leading={<TrashIcon className="h-4 w-4" strokeWidth={1.7} />}
                onClick={() => {
                  clearError();
                  onChange('');
                }}
              >
                Remove
              </Button>
            </div>
          </>
        ) : (
          <FileDrop
            id={id}
            accept={ACCEPT}
            onFile={handleFile}
            icon={PhotoIcon}
            invalid={Boolean(error)}
            title={
              <>
                Drop an image here or <span className="underline decoration-line-strong underline-offset-4">browse</span>
              </>
            }
            hint="Landscape works best, around 1600 × 1000"
          />
        )}

        {uploadError ? (
          <FieldError>{uploadError}</FieldError>
        ) : error ? (
          <FieldError>{error}</FieldError>
        ) : (
          <FieldHint>{hint}</FieldHint>
        )}
      </div>
    </div>
  );
}
