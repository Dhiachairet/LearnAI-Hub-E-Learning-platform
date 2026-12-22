'use client';

import { useId, useState, type FormEvent } from 'react';
import { CheckCircleIcon } from '@heroicons/react/16/solid';
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';
import { Button, Field, Input, Modal, Notice } from '@/app/components/ui';
import { cn } from '@/app/lib/cn';
import { ROLE_OPTIONS, plural, type AdminUser, type UserFormValues, type UserRole } from './types';

const MIN_PASSWORD = 8;

function initialValues(user?: AdminUser | null): UserFormValues {
  return {
    name: user?.name ?? '',
    email: user?.email ?? '',
    role: user ? user.role : 'student',
    password: '',
  };
}

/**
 * Create a user, or edit a user's name, email and role. Errors from the API
 * (duplicate email, self-demotion…) are shown inside the dialog.
 */
export function UserFormModal({
  open,
  mode,
  user,
  isSelf = false,
  onClose,
  onSubmit,
}: {
  open: boolean;
  mode: 'create' | 'edit';
  user?: AdminUser | null;
  isSelf?: boolean;
  onClose: () => void;
  onSubmit: (values: UserFormValues) => Promise<void>;
}) {
  const formId = useId();
  const [values, setValues] = useState<UserFormValues>(() => initialValues(user));
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Reset the form each time the dialog opens (or opens for another user).
  const session = open ? `${mode}:${user?._id ?? 'new'}` : null;
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  if (session !== openedFor) {
    setOpenedFor(session);
    if (session) {
      setValues(initialValues(user));
      setError(null);
      setShowPassword(false);
    }
  }

  const set = <K extends keyof UserFormValues>(key: K, value: UserFormValues[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);

    if (mode === 'create' && values.password.length < MIN_PASSWORD) {
      setError(`The password needs at least ${MIN_PASSWORD} characters.`);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({ ...values, name: values.name.trim(), email: values.email.trim() });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const roleLocked = mode === 'edit' && isSelf;
  const losingCourses =
    mode === 'edit' && user?.role === 'instructor' && user.coursesCreated > 0 && values.role !== 'instructor';
  const becomingAdmin = values.role === 'admin' && user?.role !== 'admin';
  const firstName = user?.name.trim().split(/\s+/)[0] || 'They';

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!submitting}
      eyebrow={mode === 'create' ? 'New account' : 'Edit account'}
      title={mode === 'create' ? 'Add a user' : user?.name || 'Edit user'}
      description={
        mode === 'create'
          ? 'They can sign in with this email and password straight away.'
          : 'Update their details or change what they can access.'
      }
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={submitting}>
            {mode === 'create' ? 'Create account' : 'Save changes'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-5">
        {error && <Notice tone="danger">{error}</Notice>}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor={`${formId}-name`}>
            <Input
              id={`${formId}-name`}
              required
              maxLength={120}
              autoComplete="off"
              value={values.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="Ada Lovelace"
            />
          </Field>
          <Field label="Email" htmlFor={`${formId}-email`}>
            <Input
              id={`${formId}-email`}
              type="email"
              required
              autoComplete="off"
              value={values.email}
              onChange={(e) => set('email', e.target.value)}
              placeholder="ada@example.com"
            />
          </Field>
        </div>

        <fieldset disabled={roleLocked || submitting}>
          <legend className="mb-1.5 block text-[13px] font-medium text-ink-2">Role</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {ROLE_OPTIONS.map((option) => {
              const checked = values.role === option.value;
              return (
                <label
                  key={option.value}
                  className={cn(
                    'relative flex cursor-pointer flex-col gap-1 rounded-xl border px-3.5 py-3 transition-[border-color,background-color,box-shadow] duration-200',
                    'has-[input:focus-visible]:ring-4 has-[input:focus-visible]:ring-ink/15',
                    checked ? 'border-ink bg-card' : 'border-line bg-card/60 hover:border-line-strong',
                    roleLocked && 'cursor-not-allowed opacity-60',
                  )}
                >
                  <input
                    type="radio"
                    name={`${formId}-role`}
                    value={option.value}
                    checked={checked}
                    onChange={() => set('role', option.value as UserRole)}
                    className="sr-only"
                  />
                  <span className="flex items-center justify-between gap-2 text-sm font-medium text-ink">
                    {option.label}
                    <CheckCircleIcon
                      aria-hidden
                      className={cn('h-4 w-4 transition-opacity', checked ? 'opacity-100' : 'opacity-0')}
                    />
                  </span>
                  <span className="text-xs leading-snug text-muted">{option.description}</span>
                </label>
              );
            })}
          </div>
          {roleLocked && <p className="mt-2 text-xs text-muted">You can&apos;t change your own role.</p>}
          {mode === 'edit' && !values.role && (
            <p className="mt-2 text-xs text-muted">
              No role yet — leave it unselected to let them choose when they next sign in.
            </p>
          )}
        </fieldset>

        {losingCourses && user && (
          <Notice tone="warning">
            {firstName} owns {plural(user.coursesCreated, 'course')}. They stay in the catalogue, but {firstName} won&apos;t
            be able to edit them without the instructor role.
          </Notice>
        )}
        {becomingAdmin && !roleLocked && (
          <Notice tone="info">Admins can approve or remove any course and manage every account, including yours.</Notice>
        )}

        {mode === 'create' && (
          <Field
            label="Password"
            htmlFor={`${formId}-password`}
            hint={`At least ${MIN_PASSWORD} characters. Share it with them privately.`}
          >
            <Input
              id={`${formId}-password`}
              type={showPassword ? 'text' : 'password'}
              required
              minLength={MIN_PASSWORD}
              autoComplete="new-password"
              value={values.password}
              onChange={(e) => set('password', e.target.value)}
              trailing={
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="rounded-full p-1.5 text-muted transition-colors hover:bg-paper-2 hover:text-ink"
                >
                  {showPassword ? (
                    <EyeSlashIcon className="h-[18px] w-[18px]" strokeWidth={1.6} />
                  ) : (
                    <EyeIcon className="h-[18px] w-[18px]" strokeWidth={1.6} />
                  )}
                </button>
              }
            />
          </Field>
        )}
      </form>
    </Modal>
  );
}
