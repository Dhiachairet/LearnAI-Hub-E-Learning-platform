'use client';

import { useId } from 'react';
import { Badge, statusTone } from '@/app/components/ui';
import { cn } from '@/app/lib/cn';
import { STATUS_LABEL, type CourseStatus, type StatusChoice } from './course-model';

type Option = { value: StatusChoice; title: string; body: string };

const CURRENT_NOTE: Record<CourseStatus, string> = {
  draft: 'Private. Only you can see it.',
  pending: 'Waiting for an admin to review it.',
  approved:
    'Live in the catalog. Only an admin can publish or reject a course. You can keep it live, take it back to draft or ask for a fresh review.',
  rejected: "An admin didn't approve this version. Update it, then submit it for review again.",
  reported: 'This course was reported and an admin is looking into it. Update it and submit it for review again when it’s ready.',
};

function optionsFor(current: CourseStatus | null): Option[] {
  const live = current === 'approved';
  const keep: Option | null =
    current === 'approved'
      ? { value: 'keep', title: 'Keep it published', body: 'Your changes are visible to students as soon as you save.' }
      : current === 'rejected'
        ? { value: 'keep', title: 'Keep as rejected', body: 'Save your edits without resubmitting yet.' }
        : current === 'reported'
          ? { value: 'keep', title: 'Keep as reported', body: 'Save your edits without changing the status.' }
          : null;

  const draft: Option = live
    ? { value: 'draft', title: 'Move back to draft', body: "Takes it out of the catalog. Students can't open it until it's approved again." }
    : { value: 'draft', title: current === 'draft' ? 'Keep as draft' : 'Save as draft', body: 'Only you can see it. Come back and finish it any time.' };

  const pending: Option = live
    ? { value: 'pending', title: 'Ask for a fresh review', body: 'An admin re-checks it. It leaves the catalog until it’s approved again.' }
    : {
        value: 'pending',
        title: current === 'pending' ? 'Keep in review' : 'Submit for review',
        body: 'An admin checks the course before it appears in the catalog.',
      };

  return keep ? [keep, draft, pending] : [draft, pending];
}

/**
 * Instructors can only choose "draft" or "submit for review". Approved,
 * rejected and reported are admin decisions, shown here as read-only info.
 */
export function StatusField({
  current,
  value,
  onChange,
}: {
  current: CourseStatus | null;
  value: StatusChoice;
  onChange: (value: StatusChoice) => void;
}) {
  const name = useId();
  const options = optionsFor(current);

  return (
    <div className="space-y-4">
      {current && (
        <div className="flex flex-col gap-2 rounded-xl border border-line bg-paper/60 px-4 py-3 sm:flex-row sm:items-start sm:gap-4">
          <div className="flex shrink-0 items-center gap-2">
            <span className="eyebrow text-muted">Current status</span>
            <Badge tone={statusTone(current)} dot>
              {STATUS_LABEL[current]}
            </Badge>
          </div>
          <p className="text-[13px] leading-relaxed text-muted">{CURRENT_NOTE[current]}</p>
        </div>
      )}

      <fieldset className="min-w-0">
        <legend className="sr-only">When you save</legend>
        <div className={cn('grid gap-2', options.length === 3 ? 'md:grid-cols-3' : 'sm:grid-cols-2')}>
          {options.map((option) => {
            const checked = option.value === value;
            return (
              <label
                key={option.value}
                className={cn(
                  'relative flex cursor-pointer gap-3 rounded-xl border bg-card p-4 transition-colors duration-200',
                  'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink',
                  checked ? 'border-ink shadow-[inset_0_0_0_1px_var(--color-ink)]' : 'border-line hover:border-line-strong',
                )}
              >
                <input
                  type="radio"
                  name={name}
                  value={option.value}
                  checked={checked}
                  onChange={() => onChange(option.value)}
                  className="sr-only"
                />
                <span
                  aria-hidden
                  className={cn(
                    'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                    checked ? 'border-ink bg-ink' : 'border-line-strong bg-card',
                  )}
                >
                  {checked && <span className="h-1.5 w-1.5 rounded-full bg-brand-on-night" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-ink">{option.title}</span>
                  <span className="mt-1 block text-[13px] leading-relaxed text-muted">{option.body}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}
