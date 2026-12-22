'use client';

import { useCallback, useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { Badge, Button, Field, Input, Modal, Notice, Select, Textarea, statusTone } from '@/app/components/ui';
import {
  CATEGORIES,
  LEVELS,
  LIMITS,
  STATUS_LABEL,
  StatusConflictError,
  defaultStatusChoice,
  formatDate,
  plural,
  uid,
  type CourseLevel,
  type CoursePayload,
  type CourseStatus,
  type InstructorCourse,
  type MaterialItem,
  type QuizItem,
  type StatusChoice,
} from './course-model';
import { ChoicePills, EditorSection } from './form-bits';
import { MaterialsBuilder } from './MaterialsBuilder';
import { QuizBuilder } from './QuizBuilder';
import { StatusField } from './StatusField';
import { ThumbnailField } from './ThumbnailField';

type Basics = { title: string; description: string; category: string; level: CourseLevel; thumbnail: string };
type ErrorKey = keyof Basics | 'materials' | 'quizzes';
type Errors = Partial<Record<ErrorKey, string>>;

function initialState(course: InstructorCourse | null) {
  const status = defaultStatusChoice(course?.status ?? null);
  return {
    basics: {
      title: course?.title ?? '',
      description: course?.description ?? '',
      category: course?.category ?? '',
      level: course?.level ?? 'beginner',
      thumbnail: course?.thumbnail ?? '',
    } satisfies Basics,
    // Existing _ids are kept so student progress that references them stays valid.
    materials: (course?.materials ?? []).map((m): MaterialItem => ({ ...m, cid: uid() })),
    quizzes: (course?.quizzes ?? []).map((q): QuizItem => ({ ...q, options: [...q.options], cid: uid() })),
    status,
  };
}

function snapshot(basics: Basics, materials: MaterialItem[], quizzes: QuizItem[], status: StatusChoice) {
  return JSON.stringify([basics, materials, quizzes, status]);
}

// Courses saved before the API had length limits can hold longer text than it now
// accepts. maxLength doesn't trim an existing value, so these name the field instead.
const tooLong = (value: string | undefined, max: number) => (value ?? '').trim().length > max;
const chars = (max: number) => `${max.toLocaleString('en-US')} characters or fewer`;

function materialLengthError(materials: MaterialItem[]) {
  for (let i = 0; i < materials.length; i++) {
    const m = materials[i];
    if (tooLong(m.title, LIMITS.materialTitle)) return `Material ${i + 1}: shorten its title to ${chars(LIMITS.materialTitle)}.`;
    if (tooLong(m.description, LIMITS.materialDescription)) {
      return `Material ${i + 1}: shorten its description to ${chars(LIMITS.materialDescription)}.`;
    }
  }
  return undefined;
}

function quizLengthError(quizzes: QuizItem[]) {
  for (let i = 0; i < quizzes.length; i++) {
    const q = quizzes[i];
    if (tooLong(q.question, LIMITS.question)) return `Question ${i + 1}: shorten it to ${chars(LIMITS.question)}.`;
    const option = q.options.findIndex((o) => tooLong(o, LIMITS.option));
    if (option >= 0) {
      return `Question ${i + 1}, answer ${String.fromCharCode(65 + option)}: shorten it to ${chars(LIMITS.option)}.`;
    }
  }
  return undefined;
}

/**
 * Create / edit dialog. Mount it with a fresh `key` for every session so no
 * state leaks from one course to the next.
 */
export function CourseEditor({
  open,
  course,
  onClose,
  onSave,
}: {
  open: boolean;
  course: InstructorCourse | null;
  onClose: () => void;
  /** Resolves when saved; throws an Error with a readable message otherwise. */
  onSave: (payload: CoursePayload, courseId?: string) => Promise<void>;
}) {
  const uidPrefix = useId();
  const formId = `${uidPrefix}-form`;
  const ids = {
    title: `${uidPrefix}-title`,
    description: `${uidPrefix}-description`,
    category: `${uidPrefix}-category`,
    thumbnail: `${uidPrefix}-thumbnail`,
    level: `${uidPrefix}-level`,
    materials: `${uidPrefix}-materials`,
    quizzes: `${uidPrefix}-quizzes`,
  } satisfies Record<ErrorKey, string>;

  const [initial] = useState(() => initialState(course));
  const [basics, setBasics] = useState<Basics>(initial.basics);
  const [materials, setMaterials] = useState<MaterialItem[]>(initial.materials);
  const [quizzes, setQuizzes] = useState<QuizItem[]>(initial.quizzes);
  const [status, setStatus] = useState<StatusChoice>(initial.status);
  // The course's status on the server as far as we know. It catches up if a save hits a 409.
  const [serverStatus, setServerStatus] = useState<CourseStatus | null>(course?.status ?? null);
  const [errors, setErrors] = useState<Errors>({});
  const [thumbUploading, setThumbUploading] = useState(false);
  const [materialUploading, setMaterialUploading] = useState(false);
  const [materialPending, setMaterialPending] = useState(false);
  const [quizPending, setQuizPending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const isEdit = Boolean(course);
  const uploading = thumbUploading || materialUploading;
  const initialKey = useMemo(
    () => snapshot(initial.basics, initial.materials, initial.quizzes, initial.status),
    [initial],
  );
  const dirty =
    materialPending || quizPending || uploading || snapshot(basics, materials, quizzes, status) !== initialKey;

  // A file dropped outside a drop zone would make the browser open it and throw the
  // unsaved course away. Drop zones handle (and preventDefault) their own events first.
  useEffect(() => {
    if (!open) return;
    const guard = (e: DragEvent) => {
      if (e.defaultPrevented || !e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      if (e.type === 'dragover') e.dataTransfer.dropEffect = 'none';
    };
    window.addEventListener('dragover', guard);
    window.addEventListener('drop', guard);
    return () => {
      window.removeEventListener('dragover', guard);
      window.removeEventListener('drop', guard);
    };
  }, [open]);

  const clearError = useCallback((key: ErrorKey) => {
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  }, []);

  const setField = <K extends keyof Basics>(key: K, value: Basics[K]) => {
    setBasics((prev) => ({ ...prev, [key]: value }));
    clearError(key);
  };

  // Functional update so an upload finishing late never overwrites typed fields.
  const setThumbnail = useCallback(
    (url: string) => {
      setBasics((prev) => ({ ...prev, thumbnail: url }));
      clearError('thumbnail');
    },
    [clearError],
  );

  const onMaterialPending = useCallback(
    (pending: boolean) => {
      setMaterialPending(pending);
      if (!pending) clearError('materials');
    },
    [clearError],
  );

  const onQuizPending = useCallback(
    (pending: boolean) => {
      setQuizPending(pending);
      if (!pending) clearError('quizzes');
    },
    [clearError],
  );

  const changeStatus = (next: StatusChoice) => {
    setStatus(next);
    if (next !== 'pending') clearError('thumbnail');
  };

  const validate = (): Errors => {
    const next: Errors = {};
    if (!basics.title.trim()) next.title = 'Give your course a title.';
    else if (tooLong(basics.title, LIMITS.title)) next.title = `Shorten the title to ${chars(LIMITS.title)}.`;
    if (!basics.description.trim()) next.description = 'Add a short description so students know what they will learn.';
    else if (tooLong(basics.description, LIMITS.description)) {
      next.description = `Shorten the description to ${chars(LIMITS.description)}.`;
    }
    if (!basics.category) next.category = 'Choose a category.';
    if (status === 'pending' && !basics.thumbnail) next.thumbnail = 'Add a cover image before submitting for review.';
    if (materialPending) next.materials = "You have a material that isn't in the list yet. Add it, or clear it.";
    else next.materials = materialLengthError(materials);
    if (quizPending) next.quizzes = "You have a question that isn't in the quiz yet. Add it, or clear it.";
    else next.quizzes = quizLengthError(quizzes);
    return next;
  };

  const focusFirstError = (next: Errors) => {
    const order: ErrorKey[] = ['title', 'description', 'category', 'thumbnail', 'materials', 'quizzes'];
    const first = order.find((key) => next[key]);
    if (!first) return;
    const el = document.getElementById(ids[first]);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
      el.focus({ preventScroll: true });
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving || uploading) return;
    setSubmitError(null);
    setConfirmDiscard(false);

    const next = validate();
    setErrors(next);
    if (Object.values(next).some(Boolean)) {
      setSubmitError('A few things need your attention before saving.');
      focusFirstError(next);
      return;
    }

    // A status is sent only when the instructor picks a different option: "keep", or the
    // option the editor opened on, sends none and the server leaves the status alone.
    // So a save from a stale list can't pull a since-approved course out of the catalog.
    // When one is sent, expectedStatus lets the API refuse it (409) if the course moved on.
    const statusChange = status === 'keep' || (course && status === defaultStatusChoice(serverStatus)) ? null : status;
    const payload: CoursePayload = {
      title: basics.title.trim(),
      description: basics.description.trim(),
      category: basics.category,
      level: basics.level,
      thumbnail: basics.thumbnail,
      materials: materials.map(({ cid: _cid, ...m }) => m),
      quizzes: quizzes.map(({ cid: _cid, ...q }) => q),
      ...(statusChange ? { status: statusChange, ...(serverStatus ? { expectedStatus: serverStatus } : {}) } : {}),
    };

    setSaving(true);
    try {
      await onSave(payload, course?._id);
    } catch (err) {
      if (err instanceof StatusConflictError) {
        // Catch up with the real status and let the instructor choose again; their edits stay.
        setServerStatus(err.currentStatus);
        setStatus(defaultStatusChoice(err.currentStatus));
        setSubmitError(
          `This course is now “${STATUS_LABEL[err.currentStatus]}”. Its status changed after you opened it, so nothing was saved. Your edits are still here: check Publishing, then save again.`,
        );
        document.getElementById(`${uidPrefix}-publishing`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        setSubmitError(err instanceof Error ? err.message : 'Could not save the course. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  };

  const requestClose = useCallback(() => {
    if (saving) return;
    if (dirty) setConfirmDiscard(true);
    else onClose();
  }, [saving, dirty, onClose]);

  const submitLabel = !course
    ? status === 'pending'
      ? 'Create & submit for review'
      : 'Create draft'
    : status === 'keep'
      ? 'Save changes'
      : status === 'draft'
        ? serverStatus === 'draft'
          ? 'Save draft'
          : 'Save as draft'
        : serverStatus === 'pending'
          ? 'Save changes'
          : 'Save & submit for review';

  const categoryOptions =
    basics.category && !CATEGORIES.includes(basics.category) ? [basics.category, ...CATEGORIES] : CATEGORIES;

  const footer = confirmDiscard ? (
    <>
      <p className="mr-auto text-sm text-ink-2">Discard your unsaved changes?</p>
      <Button variant="ghost" onClick={() => setConfirmDiscard(false)}>
        Keep editing
      </Button>
      <Button variant="danger" onClick={onClose}>
        Discard
      </Button>
    </>
  ) : (
    <>
      {submitError && (
        <Notice tone="danger" className="w-full" onDismiss={() => setSubmitError(null)}>
          {submitError}
        </Notice>
      )}
      <p className="mr-auto hidden font-mono text-[11px] tabular-nums text-muted sm:block" aria-live="polite">
        {uploading
          ? 'Waiting for the upload to finish…'
          : `${plural(materials.length, 'material')} · ${plural(quizzes.length, 'question')}`}
      </p>
      <Button variant="ghost" onClick={requestClose} disabled={saving}>
        Cancel
      </Button>
      <Button type="submit" form={formId} loading={saving} disabled={uploading}>
        {submitLabel}
      </Button>
    </>
  );

  return (
    <Modal
      open={open}
      onClose={requestClose}
      size="xl"
      dismissible={!saving}
      eyebrow={isEdit ? 'Edit course' : 'New course'}
      title={
        course ? (
          <span className="line-clamp-2">{course.title}</span>
        ) : (
          <>
            Start a new <em className="italic">course</em>
          </>
        )
      }
      description={
        course ? (
          <span className="inline-flex flex-wrap items-center gap-2">
            <Badge tone={statusTone(serverStatus ?? course.status)} dot>
              {STATUS_LABEL[serverStatus ?? course.status]}
            </Badge>
            <span>Last updated {formatDate(course.updatedAt)}</span>
          </span>
        ) : (
          'Drafts stay private until you submit them for review.'
        )
      }
      footer={footer}
    >
      <form id={formId} onSubmit={handleSubmit} noValidate>
        <EditorSection
          id={`${uidPrefix}-basics`}
          index={1}
          title="Basics"
          description="What the course is called, what it covers and who it's for."
        >
          <Field label="Title" htmlFor={ids.title} error={errors.title}>
            <Input
              id={ids.title}
              value={basics.title}
              maxLength={LIMITS.title}
              invalid={Boolean(errors.title)}
              placeholder="e.g. Practical machine learning with Python"
              onChange={(e) => setField('title', e.target.value)}
            />
          </Field>
          <Field label="Description" htmlFor={ids.description} error={errors.description}>
            <Textarea
              id={ids.description}
              rows={4}
              value={basics.description}
              maxLength={LIMITS.description}
              invalid={Boolean(errors.description)}
              placeholder="What will students be able to do after this course?"
              onChange={(e) => setField('description', e.target.value)}
            />
          </Field>
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="Category" htmlFor={ids.category} error={errors.category}>
              <Select
                id={ids.category}
                value={basics.category}
                invalid={Boolean(errors.category)}
                onChange={(e) => setField('category', e.target.value)}
              >
                <option value="">Choose a category</option>
                {categoryOptions.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </Select>
            </Field>
            <ChoicePills
              legend="Level"
              name={ids.level}
              value={basics.level}
              onChange={(level) => setField('level', level)}
              options={LEVELS}
            />
          </div>
        </EditorSection>

        <EditorSection
          id={`${uidPrefix}-cover`}
          index={2}
          title="Cover image"
          description="Shown on course cards in the catalog and on the course page."
        >
          <ThumbnailField
            id={ids.thumbnail}
            value={basics.thumbnail}
            onChange={setThumbnail}
            onUploadingChange={setThumbUploading}
            title={basics.title}
            category={basics.category}
            required={status === 'pending'}
            error={errors.thumbnail}
          />
        </EditorSection>

        <EditorSection
          id={`${uidPrefix}-materials-section`}
          index={3}
          title="Materials"
          description="PDFs, images and YouTube videos, in the order students should work through them."
        >
          <MaterialsBuilder
            id={ids.materials}
            materials={materials}
            setMaterials={setMaterials}
            onUploadingChange={setMaterialUploading}
            onPendingChange={onMaterialPending}
            pendingError={errors.materials}
          />
        </EditorSection>

        <EditorSection
          id={`${uidPrefix}-quiz-section`}
          index={4}
          title="Quiz"
          description="Students need 70% to pass and earn their certificate."
        >
          <QuizBuilder
            id={ids.quizzes}
            quizzes={quizzes}
            setQuizzes={setQuizzes}
            onPendingChange={onQuizPending}
            pendingError={errors.quizzes}
          />
        </EditorSection>

        <EditorSection
          id={`${uidPrefix}-publishing`}
          index={5}
          title="Publishing"
          description="Admins review every course before it goes live."
        >
          <StatusField current={serverStatus} value={status} onChange={changeStatus} />
        </EditorSection>
      </form>
    </Modal>
  );
}
