'use client';

import { useState, type ComponentType, type FormEvent, type SVGProps } from 'react';
import { AcademicCapIcon, ArrowRightIcon, PresentationChartLineIcon } from '@heroicons/react/24/outline';
import { CheckIcon } from '@heroicons/react/20/solid';
import { Button, Field, Notice, Select } from '../../../components/ui';
import { cn } from '../../../lib/cn';

export type SelectableRole = 'student' | 'instructor';

export interface RoleFormValues {
  role: SelectableRole;
  educationLevel?: string;
  expertiseArea?: string[];
}

const ROLES: {
  value: SelectableRole;
  title: string;
  description: string;
  meta: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}[] = [
  {
    value: 'student',
    title: 'Student',
    description: 'Enrol in courses, take the quizzes and keep your tutor close while you study.',
    meta: 'Learn · Practise · Get certified',
    Icon: AcademicCapIcon,
  },
  {
    value: 'instructor',
    title: 'Instructor',
    description: 'Build courses with lessons, readings and quizzes, and publish them to learners.',
    meta: 'Create · Publish · Teach',
    Icon: PresentationChartLineIcon,
  },
];

// Values must match EDUCATION_LEVELS / EXPERTISE_AREAS in src/app/model/User.ts
const EDUCATION_LEVELS = [
  { value: 'high-school', label: 'High school' },
  { value: 'undergraduate', label: 'Undergraduate' },
  { value: 'postgraduate', label: 'Postgraduate' },
  { value: 'self-learner', label: 'Self-learner' },
];

const EXPERTISE_AREAS = [
  { value: 'development', label: 'Development' },
  { value: 'data-science', label: 'Data science' },
  { value: 'design', label: 'Design' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'business', label: 'Business' },
  { value: 'other', label: 'Other' },
];

export function RoleForm({
  submitting,
  error,
  onDismissError,
  onSubmit,
}: {
  submitting: boolean;
  error: string | null;
  onDismissError: () => void;
  onSubmit: (values: RoleFormValues) => void;
}) {
  const [role, setRole] = useState<SelectableRole | null>(null);
  const [educationLevel, setEducationLevel] = useState('');
  const [expertise, setExpertise] = useState<string[]>([]);

  const toggleExpertise = (value: string) =>
    setExpertise((current) => (current.includes(value) ? current.filter((v) => v !== value) : [...current, value]));

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!role) return;
    onSubmit(
      role === 'student'
        ? { role, educationLevel: educationLevel || undefined }
        : { role, expertiseArea: expertise },
    );
  };

  return (
    <form onSubmit={handleSubmit} className="mt-8">
      <fieldset>
        <legend className="eyebrow mb-3 text-muted">I’m here to…</legend>
        <div className="grid gap-3">
          {ROLES.map(({ value, title, description, meta, Icon }) => {
            const selected = role === value;
            return (
              <label
                key={value}
                className={cn(
                  'group relative flex cursor-pointer gap-4 rounded-2xl border p-5 transition-[border-color,background-color,box-shadow] duration-200',
                  'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink',
                  selected
                    ? 'border-ink bg-card shadow-[inset_0_0_0_1px_var(--color-ink)]'
                    : 'border-line bg-card/60 hover:border-line-strong hover:bg-card',
                )}
              >
                <input
                  type="radio"
                  name="role"
                  value={value}
                  checked={selected}
                  onChange={() => setRole(value)}
                  className="sr-only"
                />
                <span
                  className={cn(
                    'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition-colors duration-200',
                    selected ? 'bg-brand text-brand-fg' : 'bg-paper-2 text-ink-2 group-hover:bg-brand-soft',
                  )}
                >
                  <Icon className="h-6 w-6" strokeWidth={1.5} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-3">
                    <span className="font-display text-[28px] leading-none text-ink">{title}</span>
                    <span
                      aria-hidden
                      className={cn(
                        'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors duration-200',
                        selected ? 'border-ink bg-brand text-brand-fg' : 'border-line-strong bg-card',
                      )}
                    >
                      {selected && <CheckIcon className="h-3.5 w-3.5" />}
                    </span>
                  </span>
                  <span className="mt-2 block text-sm leading-relaxed text-muted">{description}</span>
                  <span className="eyebrow mt-3 block text-faint">{meta}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {role === 'student' && (
        <div key="student" className="mt-6 animate-fade-up">
          <Field label="Where are you in your studies?" htmlFor="educationLevel" hint="Optional — helps us suggest courses.">
            <Select id="educationLevel" value={educationLevel} onChange={(e) => setEducationLevel(e.target.value)}>
              <option value="">Prefer not to say</option>
              {EDUCATION_LEVELS.map((level) => (
                <option key={level.value} value={level.value}>
                  {level.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      )}

      {role === 'instructor' && (
        <fieldset key="instructor" className="mt-6 animate-fade-up">
          <legend className="mb-1.5 block text-[13px] font-medium text-ink-2">
            What do you teach? <span className="font-normal text-muted">Optional</span>
          </legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {EXPERTISE_AREAS.map((area) => {
              const checked = expertise.includes(area.value);
              return (
                <label
                  key={area.value}
                  className={cn(
                    'inline-flex h-9 cursor-pointer select-none items-center gap-1.5 rounded-full border px-3.5 text-[13px] transition-colors duration-200',
                    'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink',
                    checked
                      ? 'border-ink bg-ink text-paper'
                      : 'border-line bg-card text-ink-2 hover:border-line-strong hover:text-ink',
                  )}
                >
                  <input
                    type="checkbox"
                    value={area.value}
                    checked={checked}
                    onChange={() => toggleExpertise(area.value)}
                    className="sr-only"
                  />
                  {checked && <CheckIcon className="h-3.5 w-3.5 text-brand-on-night" aria-hidden />}
                  {area.label}
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      {error && (
        <div className="mt-6" aria-live="polite">
          <Notice tone="danger" onDismiss={onDismissError}>
            {error}
          </Notice>
        </div>
      )}

      <Button
        type="submit"
        size="lg"
        className="mt-8 w-full"
        disabled={!role}
        loading={submitting}
        trailing={<ArrowRightIcon className="h-4 w-4" strokeWidth={1.8} />}
      >
        {submitting ? 'Setting up your account…' : role ? `Continue as ${role === 'student' ? 'a student' : 'an instructor'}` : 'Choose a role to continue'}
      </Button>
    </form>
  );
}
