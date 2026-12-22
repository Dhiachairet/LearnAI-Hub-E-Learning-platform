'use client';

import { motion, useReducedMotion } from 'motion/react';
import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowPathIcon, CheckIcon, Square2StackIcon } from '@heroicons/react/24/outline';
import Link from 'next/link';
import { cn } from '../../lib/cn';
import { LogoMark, Notice } from '../ui';
import { Markdown } from './Markdown';
import type { TutorMessage } from './useTutorChat';

export type Suggestion = { label: string; prompt: string };

function Stamp({ at, className }: { at?: number; className?: string }) {
  if (!at) return null;
  const date = new Date(at);
  const today = date.toDateString() === new Date().toDateString();
  const label = today
    ? date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : date.toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  return (
    <time dateTime={date.toISOString()} className={cn('font-mono text-[11px] tabular-nums text-faint', className)}>
      {label}
    </time>
  );
}

function TutorLabel({ at, children }: { at?: number; children?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-2">
      <LogoMark className="h-[18px] w-[18px] rounded-[5px]" />
      <span className="text-[13px] font-medium tracking-tight text-ink">Tutor</span>
      <Stamp at={at} />
      {children}
    </div>
  );
}

function ThinkingDots() {
  const reduce = useReducedMotion();
  return (
    <div className="flex h-7 items-center gap-2.5" role="status" aria-label="Tutor is thinking">
      <span className="flex items-center gap-1">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="h-1.5 w-1.5 rounded-full bg-ink"
            initial={{ opacity: 0.2 }}
            animate={reduce ? { opacity: 0.5 } : { opacity: [0.2, 0.85, 0.2] }}
            transition={reduce ? undefined : { duration: 1.1, repeat: Infinity, delay: i * 0.16, ease: 'easeInOut' }}
          />
        ))}
      </span>
      <span className="eyebrow text-[10px] text-faint">Thinking</span>
    </div>
  );
}

function Caret() {
  return <span aria-hidden className="ml-1 inline-block h-[1.05em] w-[3px] translate-y-[3px] animate-pulse rounded-full bg-ink/70" />;
}

function CopyAnswer({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[12px] text-muted transition-colors hover:bg-paper-2 hover:text-ink"
    >
      {copied ? <CheckIcon className="h-3.5 w-3.5" strokeWidth={1.8} /> : <Square2StackIcon className="h-3.5 w-3.5" strokeWidth={1.6} />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

// Memoised: while an answer streams only its own bubble re-renders, so older
// answers aren't re-parsed as Markdown on every chunk.
const Message = memo(function Message({ message }: { message: TutorMessage }) {
  if (message.role === 'user') {
    const failed = message.status === 'failed';
    return (
      <div className="flex flex-col items-end">
        <div
          className={cn(
            'max-w-[86%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-paper-2 px-4 py-2.5 text-[15px] leading-relaxed text-ink',
            failed && 'opacity-70',
          )}
        >
          {message.content}
        </div>
        {(failed || message.at) && (
          <span className="mt-1.5 flex items-center gap-2 pr-1">
            {failed && <span className="text-[11px] font-medium text-danger">Not answered</span>}
            <Stamp at={message.at} />
          </span>
        )}
      </div>
    );
  }

  const streaming = message.status === 'streaming';
  return (
    <div className="group/answer">
      <TutorLabel at={message.at}>
        {message.status === 'stopped' && <span className="eyebrow text-[10px] text-faint">Stopped</span>}
        {!streaming && message.content && (
          <span className="-my-1 ml-auto transition-opacity sm:opacity-0 sm:focus-within:opacity-100 sm:group-hover/answer:opacity-100">
            <CopyAnswer text={message.content} />
          </span>
        )}
      </TutorLabel>
      {message.content ? (
        <Markdown text={message.content} trailing={streaming ? <Caret /> : null} />
      ) : (
        <ThinkingDots />
      )}
    </div>
  );
});

function EmptyThread({
  courseTitle,
  suggestions,
  onPick,
}: {
  courseTitle: string | null;
  suggestions: Suggestion[];
  onPick: (s: Suggestion) => void;
}) {
  return (
    <div className="flex min-h-full flex-col justify-end pb-1">
      <p className="eyebrow text-muted">Your study companion</p>
      <h3 className="mt-3 font-display text-[34px] leading-[1.02] text-ink">
        What are we <em>learning</em> today?
      </h3>
      <p className="mt-3 text-[14px] leading-relaxed text-muted">
        {courseTitle ? (
          <>
            You&apos;re on <span className="font-medium text-ink-2">{courseTitle}</span>. Ask about any lesson, or start
            with one of these.
          </>
        ) : (
          <>Ask about a concept, get a lesson explained in plain words, or test yourself before the quiz.</>
        )}
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        {suggestions.map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={() => onPick(s)}
            className="rounded-full border border-line-strong bg-card px-3.5 py-2 text-[13px] font-medium leading-none text-ink-2 transition-[border-color,color,background-color,transform] duration-200 hover:border-ink hover:bg-paper-2/50 hover:text-ink active:scale-[0.97]"
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Thread({
  messages,
  busy,
  courseTitle,
  suggestions,
  onPick,
  failure,
  onRetry,
  signInHref,
}: {
  messages: TutorMessage[];
  busy: boolean;
  courseTitle: string | null;
  suggestions: Suggestion[];
  onPick: (s: Suggestion) => void;
  failure: { message: string; prompt: string | null; signIn?: boolean } | null;
  onRetry: () => void;
  signInHref: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);

  // Follow new text only while the reader is at the bottom.
  const onScroll = () => {
    const el = scroller.current;
    if (el) pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const last = messages[messages.length - 1];
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (last?.role === 'user' || last?.content === '') pinned.current = true;
    if (pinned.current) el.scrollTop = el.scrollHeight;
  }, [messages.length, last?.content, last?.role, failure]);

  return (
    <div
      ref={scroller}
      onScroll={onScroll}
      role="log"
      aria-live="polite"
      aria-busy={busy}
      aria-label="Conversation"
      className="scrollbar-thin flex-1 overflow-y-auto overscroll-contain px-5 py-6"
    >
      {messages.length === 0 ? (
        <EmptyThread courseTitle={courseTitle} suggestions={suggestions} onPick={onPick} />
      ) : (
        <div className="space-y-6">
          {messages.map((m) => (
            <Message key={m.id} message={m} />
          ))}
        </div>
      )}

      {failure && (
        <Notice tone="danger" className="mt-6 text-[13px]">
          <p className="leading-relaxed">{failure.message}</p>
          {failure.signIn ? (
            <Link href={signInHref} className="mt-2 inline-flex font-semibold underline underline-offset-2">
              Sign in again
            </Link>
          ) : failure.prompt ? (
            <button
              type="button"
              onClick={onRetry}
              disabled={busy}
              className="mt-2 inline-flex items-center gap-1.5 font-semibold underline-offset-2 hover:underline disabled:opacity-50"
            >
              <ArrowPathIcon className="h-3.5 w-3.5" strokeWidth={1.8} />
              Try again
            </button>
          ) : null}
        </Notice>
      )}
    </div>
  );
}
