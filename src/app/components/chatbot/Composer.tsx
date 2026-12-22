'use client';

import { forwardRef, useEffect, useId, useImperativeHandle, useRef, type KeyboardEvent } from 'react';
import { ArrowUpIcon, StopIcon } from '@heroicons/react/24/outline';
import { Button } from '../ui';

const MAX_CHARS = 4000;

export type ComposerHandle = { focus: () => void };

/** Auto-growing message box. Enter sends, Shift+Enter adds a new line. */
export const Composer = forwardRef<
  ComposerHandle,
  {
    value: string;
    onChange: (value: string) => void;
    onSend: () => void;
    onStop: () => void;
    busy: boolean;
    placeholder: string;
  }
>(function Composer({ value, onChange, onSend, onStop, busy, placeholder }, ref) {
  const textarea = useRef<HTMLTextAreaElement>(null);
  const id = useId();

  useImperativeHandle(ref, () => ({ focus: () => textarea.current?.focus() }), []);

  useEffect(() => {
    const el = textarea.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [value]);

  const canSend = value.trim().length > 0 && !busy;

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (canSend) onSend();
    }
  };

  const nearLimit = value.length > MAX_CHARS * 0.9;

  return (
    <form
      className="shrink-0 border-t border-line bg-card px-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSend) onSend();
      }}
    >
      <div className="flex items-end gap-2 rounded-2xl border border-line bg-paper/70 p-1.5 pl-4 transition-[border-color,box-shadow,background-color] duration-200 focus-within:border-ink focus-within:bg-card focus-within:ring-4 focus-within:ring-ink/[0.06] hover:border-line-strong">
        <label htmlFor={id} className="sr-only">
          Message the tutor
        </label>
        <textarea
          id={id}
          ref={textarea}
          rows={1}
          value={value}
          maxLength={MAX_CHARS}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          className="max-h-[168px] min-h-[40px] flex-1 resize-none bg-transparent py-2 text-[15px] leading-relaxed text-ink outline-none placeholder:text-faint focus:outline-none focus-visible:outline-none"
        />
        {busy ? (
          <Button type="button" size="icon" variant="outline" onClick={onStop} aria-label="Stop answering" className="shrink-0">
            <StopIcon className="h-4 w-4" strokeWidth={1.8} />
          </Button>
        ) : (
          <Button type="submit" size="icon" disabled={!canSend} aria-label="Send message" className="shrink-0">
            <ArrowUpIcon className="h-[18px] w-[18px]" strokeWidth={1.8} />
          </Button>
        )}
      </div>
      <p className="mt-2 px-1 text-center text-[11px] text-faint">
        {nearLimit ? (
          <span className="font-mono tabular-nums">
            {value.length.toLocaleString('en')} / {MAX_CHARS.toLocaleString('en')} characters
          </span>
        ) : (
          'The tutor can make mistakes. Check important facts.'
        )}
      </p>
    </form>
  );
});
