'use client';

import { useEffect, useId, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  PencilSquareIcon,
  PlusIcon,
  TrashIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { Button, Field, FieldError, FieldHint, Input } from '@/app/components/ui';
import { cn } from '@/app/lib/cn';
import { LIMITS, MAX_OPTIONS, MIN_OPTIONS, uid, type QuizItem } from './course-model';
import { preventEnterSubmit } from './form-bits';

type Draft = { question: string; options: string[]; correctAnswer: number };
type DraftErrors = { question?: string; options?: string };

const emptyDraft = (): Draft => ({ question: '', options: ['', '', '', ''], correctAnswer: 0 });

const letter = (index: number) => String.fromCharCode(65 + index);

function sameDraft(a: Draft, b: Draft) {
  return (
    a.question === b.question &&
    a.correctAnswer === b.correctAnswer &&
    a.options.length === b.options.length &&
    a.options.every((o, i) => o === b.options[i])
  );
}

export function QuizBuilder({
  id,
  quizzes,
  setQuizzes,
  onPendingChange,
  pendingError,
}: {
  id: string;
  quizzes: QuizItem[];
  setQuizzes: Dispatch<SetStateAction<QuizItem[]>>;
  /** True while the composer holds a question that hasn't been added */
  onPendingChange: (pending: boolean) => void;
  pendingError?: string;
}) {
  const fieldId = useId();
  const composerRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [editing, setEditing] = useState<{ cid: string; original: Draft } | null>(null);
  const [errors, setErrors] = useState<DraftErrors>({});

  const pending = useMemo(() => {
    if (editing) return !sameDraft(draft, editing.original);
    return Boolean(draft.question.trim() || draft.options.some((o) => o.trim()));
  }, [draft, editing]);

  useEffect(() => {
    onPendingChange(pending);
  }, [pending, onPendingChange]);

  const reset = () => {
    setDraft(emptyDraft());
    setEditing(null);
    setErrors({});
  };

  const setOption = (index: number, value: string) => {
    setDraft((prev) => ({ ...prev, options: prev.options.map((o, i) => (i === index ? value : o)) }));
    if (errors.options) setErrors((prev) => ({ ...prev, options: undefined }));
  };

  const addOption = () => {
    setDraft((prev) => (prev.options.length >= MAX_OPTIONS ? prev : { ...prev, options: [...prev.options, ''] }));
  };

  const removeOption = (index: number) => {
    setDraft((prev) => {
      if (prev.options.length <= MIN_OPTIONS) return prev;
      const options = prev.options.filter((_, i) => i !== index);
      let correctAnswer = prev.correctAnswer;
      if (index === correctAnswer) correctAnswer = 0;
      else if (index < correctAnswer) correctAnswer -= 1;
      return { ...prev, options, correctAnswer };
    });
  };

  const save = () => {
    const next: DraftErrors = {};
    const options = draft.options.map((o) => o.trim());
    if (!draft.question.trim()) next.question = 'Write the question.';
    if (options.some((o) => !o)) {
      next.options = 'Fill in every option, or remove the empty ones.';
    } else if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) {
      next.options = 'Two options are the same. Make each answer different.';
    }
    setErrors(next);
    if (next.question || next.options) return;

    const item = {
      question: draft.question.trim(),
      options,
      correctAnswer: Math.min(Math.max(draft.correctAnswer, 0), options.length - 1),
    };
    if (editing) {
      setQuizzes((prev) => prev.map((q) => (q.cid === editing.cid ? { ...q, ...item } : q)));
    } else {
      setQuizzes((prev) => [...prev, { ...item, cid: uid() }]);
    }
    reset();
  };

  const startEdit = (item: QuizItem) => {
    const options = item.options.length >= MIN_OPTIONS ? [...item.options] : [...item.options, '', ''].slice(0, MIN_OPTIONS);
    const original: Draft = {
      question: item.question,
      options,
      correctAnswer: item.correctAnswer >= 0 && item.correctAnswer < options.length ? item.correctAnswer : 0,
    };
    setDraft(original);
    setEditing({ cid: item.cid, original });
    setErrors({});
    composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const move = (index: number, delta: -1 | 1) => {
    setQuizzes((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const remove = (cid: string) => {
    setQuizzes((prev) => prev.filter((q) => q.cid !== cid));
    if (editing?.cid === cid) reset();
  };

  return (
    <div className="space-y-4">
      {quizzes.length > 0 ? (
        <ol className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-card">
          {quizzes.map((quiz, index) => {
            const isEditing = editing?.cid === quiz.cid;
            return (
              <li
                key={quiz.cid}
                className={cn('flex flex-col gap-3 px-3.5 py-3.5 sm:flex-row sm:gap-4', isEditing && 'bg-brand-soft/60')}
              >
                <div className="flex min-w-0 flex-1 gap-3">
                  <span className="w-7 shrink-0 pt-0.5 font-mono text-[11px] tabular-nums text-faint">
                    Q{String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink">{quiz.question || 'Untitled question'}</p>
                    <ul className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
                      {quiz.options.map((option, optIndex) => {
                        const correct = optIndex === quiz.correctAnswer;
                        return (
                          <li
                            key={optIndex}
                            className={cn(
                              'flex min-w-0 items-start gap-2 text-[13px]',
                              correct ? 'font-medium text-success' : 'text-muted',
                            )}
                          >
                            <span className="w-3.5 shrink-0 pt-px font-mono text-[11px]">
                              {correct ? <CheckIcon className="h-3.5 w-3.5" strokeWidth={2} /> : letter(optIndex)}
                            </span>
                            <span className="min-w-0 break-words">
                              {correct && <span className="sr-only">Correct answer: </span>}
                              {option}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
                <div className="flex shrink-0 items-start justify-end gap-0.5">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Move question ${index + 1} up`}
                    title="Move up"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUpIcon className="h-4 w-4" strokeWidth={1.7} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Move question ${index + 1} down`}
                    title="Move down"
                    disabled={index === quizzes.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDownIcon className="h-4 w-4" strokeWidth={1.7} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Edit question ${index + 1}`}
                    title="Edit"
                    onClick={() => startEdit(quiz)}
                  >
                    <PencilSquareIcon className="h-4 w-4" strokeWidth={1.7} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove question ${index + 1}`}
                    title="Remove"
                    className="hover:bg-danger-soft hover:text-danger"
                    onClick={() => remove(quiz.cid)}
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
          No quiz yet. Without one, the course is complete once a student finishes every material.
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
        <p className="text-sm font-semibold tracking-tight text-ink">
          {editing ? 'Edit question' : 'Add a question'}
        </p>

        <Field label="Question" htmlFor={`${fieldId}-q`} error={errors.question}>
          <Input
            id={`${fieldId}-q`}
            value={draft.question}
            maxLength={LIMITS.question}
            placeholder="e.g. Which of these is a supervised learning task?"
            invalid={Boolean(errors.question)}
            onKeyDown={preventEnterSubmit}
            onChange={(e) => {
              const value = e.target.value;
              setDraft((prev) => ({ ...prev, question: value }));
              if (errors.question) setErrors((prev) => ({ ...prev, question: undefined }));
            }}
          />
        </Field>

        <fieldset className="min-w-0">
          <legend className="mb-1.5 block text-[13px] font-medium text-ink-2">Answers</legend>
          <div className="space-y-2">
            {draft.options.map((option, index) => {
              const correct = index === draft.correctAnswer;
              return (
                <div key={index} className="flex items-center gap-2">
                  <label
                    title={correct ? 'Correct answer' : 'Mark as correct'}
                    className={cn(
                      'flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors duration-200',
                      'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink',
                      correct
                        ? 'border-success bg-success-soft text-success'
                        : 'border-line bg-card text-muted hover:border-line-strong hover:text-ink',
                    )}
                  >
                    <input
                      type="radio"
                      name={`${fieldId}-correct`}
                      checked={correct}
                      onChange={() => setDraft((prev) => ({ ...prev, correctAnswer: index }))}
                      className="sr-only"
                      aria-label={`Mark answer ${letter(index)} as correct`}
                    />
                    {correct ? (
                      <CheckIcon className="h-4 w-4" strokeWidth={2} />
                    ) : (
                      <span className="font-mono text-xs">{letter(index)}</span>
                    )}
                  </label>
                  <div className="min-w-0 flex-1">
                    <Input
                      value={option}
                      maxLength={LIMITS.option}
                      aria-label={`Answer ${letter(index)}`}
                      placeholder={`Answer ${letter(index)}`}
                      invalid={Boolean(errors.options) && !option.trim()}
                      onKeyDown={preventEnterSubmit}
                      onChange={(e) => setOption(index, e.target.value)}
                    />
                  </div>
                  {draft.options.length > MIN_OPTIONS && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove answer ${letter(index)}`}
                      title="Remove answer"
                      onClick={() => removeOption(index)}
                    >
                      <XMarkIcon className="h-4 w-4" strokeWidth={1.7} />
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
          {errors.options ? (
            <FieldError>{errors.options}</FieldError>
          ) : (
            <FieldHint>Select the letter next to the correct answer. Between {MIN_OPTIONS} and {MAX_OPTIONS} answers.</FieldHint>
          )}
        </fieldset>

        {pendingError && <FieldError>{pendingError}</FieldError>}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={addOption}
            disabled={draft.options.length >= MAX_OPTIONS}
            leading={<PlusIcon className="h-4 w-4" strokeWidth={1.8} />}
          >
            Add answer
          </Button>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {(editing || pending) && (
              <Button variant="ghost" size="sm" onClick={reset}>
                {editing ? 'Cancel' : 'Clear'}
              </Button>
            )}
            <Button
              variant={editing ? 'primary' : 'outline'}
              size="sm"
              onClick={save}
              leading={editing ? undefined : <PlusIcon className="h-4 w-4" strokeWidth={1.8} />}
            >
              {editing ? 'Save question' : 'Add question'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
