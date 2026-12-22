'use client';

import { useEffect, useId, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import {
  ArrowDownIcon,
  ArrowPathIcon,
  ArrowTopRightOnSquareIcon,
  ArrowUpIcon,
  DocumentTextIcon,
  LinkIcon,
  PencilSquareIcon,
  PhotoIcon,
  PlayCircleIcon,
  PlusIcon,
  TrashIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { Button, Field, FieldError, Input, Textarea, buttonClasses } from '@/app/components/ui';
import { cn } from '@/app/lib/cn';
import { UPLOAD_RULES } from '@/app/lib/upload-client';
import {
  LIMITS,
  MATERIAL_LABEL,
  fileNameFromUrl,
  materialSource,
  parseYouTubeId,
  stripExtension,
  uid,
  youtubeWatchUrl,
  type MaterialItem,
  type MaterialType,
} from './course-model';
import { ChoicePills, FileDrop, FilePickButton, UploadProgress, preventEnterSubmit, useUploader } from './form-bits';

export const MATERIAL_ICON = {
  pdf: DocumentTextIcon,
  image: PhotoIcon,
  youtube: PlayCircleIcon,
} as const;

const TYPE_OPTIONS: { value: MaterialType; label: string; icon: (typeof MATERIAL_ICON)[MaterialType] }[] = [
  { value: 'pdf', label: 'PDF', icon: DocumentTextIcon },
  { value: 'image', label: 'Image', icon: PhotoIcon },
  { value: 'youtube', label: 'YouTube', icon: PlayCircleIcon },
];

type Draft = { type: MaterialType; title: string; description: string; url: string; fileName: string };
type DraftErrors = { url?: string; title?: string };

const emptyDraft = (type: MaterialType = 'pdf'): Draft => ({ type, title: '', description: '', url: '', fileName: '' });

function draftFrom(item: MaterialItem): Draft {
  return {
    type: item.type,
    title: item.title,
    description: item.description ?? '',
    url: item.url,
    fileName: item.type === 'youtube' ? '' : fileNameFromUrl(item.url),
  };
}

/** Placeholder title for a pasted YouTube link, so a link alone can be added. */
function youtubeAutoTitle(url: string) {
  const id = parseYouTubeId(url);
  return id ? `YouTube video ${id}` : '';
}

function sameDraft(a: Draft, b: Draft) {
  return a.type === b.type && a.title === b.title && a.description === b.description && a.url === b.url;
}

export function MaterialsBuilder({
  id,
  materials,
  setMaterials,
  onUploadingChange,
  onPendingChange,
  pendingError,
}: {
  id: string;
  materials: MaterialItem[];
  setMaterials: Dispatch<SetStateAction<MaterialItem[]>>;
  onUploadingChange: (uploading: boolean) => void;
  /** True while the composer holds something that hasn't been added to the list */
  onPendingChange: (pending: boolean) => void;
  pendingError?: string;
}) {
  const fieldId = useId();
  const composerRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<Draft>(() => emptyDraft());
  const [editing, setEditing] = useState<{ cid: string; original: Draft } | null>(null);
  const [errors, setErrors] = useState<DraftErrors>({});
  const { uploading, progress, error: uploadError, clearError, upload } = useUploader();

  const pending = useMemo(() => {
    if (editing) return !sameDraft(draft, editing.original);
    return Boolean(draft.url.trim() || draft.title.trim() || draft.description.trim());
  }, [draft, editing]);

  useEffect(() => {
    onUploadingChange(uploading);
  }, [uploading, onUploadingChange]);

  useEffect(() => {
    onPendingChange(pending);
  }, [pending, onPendingChange]);

  const reset = (type: MaterialType = draft.type) => {
    setDraft(emptyDraft(type));
    setEditing(null);
    setErrors({});
    clearError();
  };

  const changeType = (type: MaterialType) => {
    setDraft((prev) => ({
      ...prev,
      type,
      url: '',
      fileName: '',
      // Drop a title that only came from the previous YouTube link.
      title: prev.type === 'youtube' && prev.title === youtubeAutoTitle(prev.url) ? '' : prev.title,
    }));
    setErrors((prev) => ({ ...prev, url: undefined }));
    clearError();
  };

  const handleFile = async (file: File) => {
    const kind = draft.type;
    if (kind === 'youtube') return;
    setErrors((prev) => ({ ...prev, url: undefined }));
    const result = await upload(file, kind);
    if (!result) return;
    // Functional update: keep whatever was typed while the file uploaded.
    setDraft((prev) =>
      prev.type !== kind
        ? prev
        : {
            ...prev,
            url: result.url,
            fileName: result.name,
            title: prev.title.trim() ? prev.title : stripExtension(result.name),
          },
    );
  };

  const save = () => {
    const next: DraftErrors = {};
    let url = draft.url.trim();
    if (draft.type === 'youtube') {
      const videoId = parseYouTubeId(url);
      if (!url) next.url = 'Paste a YouTube link.';
      else if (!videoId) next.url = "That doesn't look like a YouTube video link.";
      else url = youtubeWatchUrl(videoId);
    } else if (!url) {
      next.url = draft.type === 'pdf' ? 'Upload a PDF first.' : 'Upload an image first.';
    }
    if (!draft.title.trim()) next.title = 'Give this material a title.';
    setErrors(next);
    if (next.url || next.title) return;

    const item = {
      type: draft.type,
      url,
      title: draft.title.trim(),
      description: draft.description.trim(),
    };
    if (editing) {
      setMaterials((prev) => prev.map((m) => (m.cid === editing.cid ? { ...m, ...item } : m)));
    } else {
      setMaterials((prev) => [...prev, { ...item, cid: uid() }]);
    }
    reset();
  };

  const startEdit = (item: MaterialItem) => {
    const original = draftFrom(item);
    setDraft(original);
    setEditing({ cid: item.cid, original });
    setErrors({});
    clearError();
    composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const move = (index: number, delta: -1 | 1) => {
    setMaterials((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const remove = (cid: string) => {
    setMaterials((prev) => prev.filter((m) => m.cid !== cid));
    if (editing?.cid === cid) reset();
  };

  const accept = draft.type === 'pdf' ? 'application/pdf,.pdf' : UPLOAD_RULES.image.types.join(',');

  return (
    <div className="space-y-4">
      {materials.length > 0 ? (
        <ol className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-card">
          {materials.map((material, index) => {
            const Icon = MATERIAL_ICON[material.type];
            const isEditing = editing?.cid === material.cid;
            return (
              <li
                key={material.cid}
                className={cn(
                  'flex flex-col gap-3 px-3.5 py-3 sm:flex-row sm:items-center sm:gap-4',
                  isEditing && 'bg-brand-soft/60',
                )}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="w-5 pt-2.5 font-mono text-[11px] tabular-nums text-faint">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-paper text-ink-2">
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.6} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{material.title || 'Untitled material'}</p>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-muted">
                      {MATERIAL_LABEL[material.type]} · {materialSource(material)}
                    </p>
                    {material.description && (
                      <p className="mt-1 line-clamp-1 text-xs text-muted">{material.description}</p>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center justify-end gap-0.5">
                  {material.url && (
                    <a
                      href={material.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open ${material.title || 'material'} in a new tab`}
                      title="Open"
                      className={cn(buttonClasses('ghost', 'icon-sm'), 'text-muted')}
                    >
                      <ArrowTopRightOnSquareIcon className="h-4 w-4" strokeWidth={1.7} />
                    </a>
                  )}
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Move ${material.title || 'material'} up`}
                    title="Move up"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUpIcon className="h-4 w-4" strokeWidth={1.7} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Move ${material.title || 'material'} down`}
                    title="Move down"
                    disabled={index === materials.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDownIcon className="h-4 w-4" strokeWidth={1.7} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Edit ${material.title || 'material'}`}
                    title="Edit"
                    disabled={uploading}
                    onClick={() => startEdit(material)}
                  >
                    <PencilSquareIcon className="h-4 w-4" strokeWidth={1.7} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove ${material.title || 'material'}`}
                    title="Remove"
                    className="hover:bg-danger-soft hover:text-danger"
                    onClick={() => remove(material.cid)}
                  >
                    <TrashIcon className="h-4 w-4" strokeWidth={1.7} />
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="rounded-xl border border-dashed border-line-strong px-4 py-5 text-sm text-muted">
          No materials yet. Students work through them in the order you list them here.
        </p>
      )}

      {/* Composer */}
      <div
        ref={composerRef}
        id={id}
        className={cn(
          'scroll-mt-4 space-y-4 rounded-xl border bg-paper/60 p-4 sm:p-5',
          pendingError ? 'border-danger' : editing ? 'border-ink' : 'border-line',
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold tracking-tight text-ink">
            {editing ? 'Edit material' : 'Add a material'}
          </p>
          <ChoicePills
            legend="Material type"
            hideLegend
            value={draft.type}
            onChange={changeType}
            options={TYPE_OPTIONS}
            disabled={uploading}
          />
        </div>

        {draft.type === 'youtube' ? (
          <Field label="YouTube link" htmlFor={`${fieldId}-url`} error={errors.url} hint="Watch, youtu.be, embed and Shorts links all work.">
            <Input
              id={`${fieldId}-url`}
              type="url"
              inputMode="url"
              leading={<LinkIcon />}
              placeholder="https://www.youtube.com/watch?v=…"
              value={draft.url}
              maxLength={LIMITS.materialUrl}
              invalid={Boolean(errors.url)}
              onKeyDown={preventEnterSubmit}
              onChange={(e) => {
                const value = e.target.value;
                setDraft((prev) => {
                  // Fill the title from the link unless the instructor has typed their own.
                  const autoTitled = !prev.title.trim() || prev.title === youtubeAutoTitle(prev.url);
                  return { ...prev, url: value, title: autoTitled ? youtubeAutoTitle(value) : prev.title };
                });
                if (errors.url || errors.title) {
                  const filled = Boolean(parseYouTubeId(value));
                  setErrors((prev) => ({ url: undefined, title: filled ? undefined : prev.title }));
                }
              }}
              onBlur={() => {
                if (draft.url.trim() && !parseYouTubeId(draft.url)) {
                  setErrors((prev) => ({ ...prev, url: "That doesn't look like a YouTube video link." }));
                }
              }}
            />
          </Field>
        ) : (
          <div>
            {uploading ? (
              <div className="rounded-xl border border-line bg-card p-4">
                <UploadProgress
                  progress={progress}
                  label={draft.type === 'pdf' ? 'Uploading PDF' : 'Uploading image'}
                />
              </div>
            ) : draft.url ? (
              <div className="flex flex-col gap-3 rounded-xl border border-line bg-card p-3.5 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-success-soft text-success">
                    {draft.type === 'pdf' ? (
                      <DocumentTextIcon className="h-[18px] w-[18px]" strokeWidth={1.6} />
                    ) : (
                      <PhotoIcon className="h-[18px] w-[18px]" strokeWidth={1.6} />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="eyebrow text-success">File ready</p>
                    <p className="mt-0.5 truncate text-sm text-ink-2">{draft.fileName || fileNameFromUrl(draft.url)}</p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <FilePickButton
                    accept={accept}
                    onFile={handleFile}
                    leading={<ArrowPathIcon className="h-4 w-4" strokeWidth={1.7} />}
                  >
                    Replace
                  </FilePickButton>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Remove file"
                    onClick={() => setDraft((prev) => ({ ...prev, url: '', fileName: '' }))}
                  >
                    <XMarkIcon className="h-4 w-4" strokeWidth={1.7} />
                  </Button>
                </div>
              </div>
            ) : (
              <FileDrop
                id={`${fieldId}-file`}
                accept={accept}
                onFile={handleFile}
                compact
                invalid={Boolean(errors.url)}
                icon={draft.type === 'pdf' ? DocumentTextIcon : PhotoIcon}
                title={
                  <>
                    Drop a {draft.type === 'pdf' ? 'PDF' : 'image'} here or{' '}
                    <span className="underline decoration-line-strong underline-offset-4">browse</span>
                  </>
                }
                hint={draft.type === 'pdf' ? UPLOAD_RULES.pdf.label : UPLOAD_RULES.image.label}
              />
            )}
            <FieldError>{uploadError ?? errors.url}</FieldError>
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Title" htmlFor={`${fieldId}-title`} error={errors.title}>
            <Input
              id={`${fieldId}-title`}
              value={draft.title}
              maxLength={LIMITS.materialTitle}
              placeholder={draft.type === 'youtube' ? 'Filled in from the link, or e.g. Lecture 1' : 'Filled in from the file name'}
              invalid={Boolean(errors.title)}
              onKeyDown={preventEnterSubmit}
              onChange={(e) => {
                const value = e.target.value;
                setDraft((prev) => ({ ...prev, title: value }));
                if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
              }}
            />
          </Field>
          <Field
            label={
              <>
                Description <span className="font-normal text-muted">· optional</span>
              </>
            }
            htmlFor={`${fieldId}-desc`}
          >
            <Textarea
              id={`${fieldId}-desc`}
              rows={1}
              value={draft.description}
              maxLength={LIMITS.materialDescription}
              placeholder="What students should take from it"
              className="min-h-11"
              onChange={(e) => {
                const value = e.target.value;
                setDraft((prev) => ({ ...prev, description: value }));
              }}
            />
          </Field>
        </div>

        {pendingError && <FieldError>{pendingError}</FieldError>}

        <div className="flex flex-wrap items-center justify-end gap-2">
          {(editing || pending) && (
            <Button variant="ghost" size="sm" onClick={() => reset()} disabled={uploading}>
              {editing ? 'Cancel' : 'Clear'}
            </Button>
          )}
          <Button
            variant={editing ? 'primary' : 'outline'}
            size="sm"
            onClick={save}
            disabled={uploading}
            leading={editing ? undefined : <PlusIcon className="h-4 w-4" strokeWidth={1.8} />}
          >
            {editing ? 'Save material' : 'Add material'}
          </Button>
        </div>
      </div>
    </div>
  );
}
