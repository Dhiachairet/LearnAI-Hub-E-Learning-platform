'use client';

import { useState, type InputHTMLAttributes } from 'react';
import { EyeIcon, EyeSlashIcon, LockClosedIcon } from '@heroicons/react/24/outline';
import { Input } from '../../../components/ui';

/** Password input with a lock icon and a show/hide toggle. */
export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { invalid?: boolean }) {
  const [visible, setVisible] = useState(false);
  return (
    <Input
      {...props}
      type={visible ? 'text' : 'password'}
      leading={<LockClosedIcon strokeWidth={1.6} />}
      trailing={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          aria-controls={props.id}
          className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-paper-2 hover:text-ink"
        >
          {visible ? (
            <EyeSlashIcon className="h-[18px] w-[18px]" strokeWidth={1.6} />
          ) : (
            <EyeIcon className="h-[18px] w-[18px]" strokeWidth={1.6} />
          )}
        </button>
      }
    />
  );
}
