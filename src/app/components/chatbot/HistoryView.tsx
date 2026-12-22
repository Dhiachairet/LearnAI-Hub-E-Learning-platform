'use client';

import { useState } from 'react';
import { ChatBubbleLeftRightIcon, PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import { cn } from '../../lib/cn';
import { Button, Notice, Skeleton, Spinner } from '../ui';
import type { ChatSummary } from './useTutorChat';

function relativeTime(iso: string) {
  const then = new Date(iso);
  const ms = Date.now() - then.getTime();
  if (Number.isNaN(ms)) return '';
  const minutes = Math.round(ms / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return then.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: days > 300 ? 'numeric' : undefined });
}

export function HistoryView({
  status,
  chats,
  activeId,
  openingId,
  onOpen,
  onDelete,
  onRetry,
  onNew,
}: {
  status: 'idle' | 'loading' | 'ready' | 'error';
  chats: ChatSummary[];
  activeId: string | null;
  openingId: string | null;
  onOpen: (id: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
  onRetry: () => void;
  onNew: () => void;
}) {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ id: string; text: string } | null>(null);

  const open = async (id: string) => {
    if (openingId) return;
    setRowError(null);
    if (!(await onOpen(id))) setRowError({ id, text: "Couldn't open this conversation. Try again." });
  };

  const remove = async (id: string) => {
    setDeletingId(id);
    setRowError(null);
    const ok = await onDelete(id);
    setDeletingId(null);
    setConfirmId(null);
    if (!ok) setRowError({ id, text: "Couldn't delete. Try again." });
  };

  return (
    <div className="scrollbar-thin flex-1 overflow-y-auto overscroll-contain">
      <div className="flex items-end justify-between gap-4 px-5 pb-4 pt-6">
        <div>
          <p className="eyebrow text-muted">History</p>
          <h3 className="mt-2 font-display text-[30px] leading-none text-ink">
            Past <em>conversations</em>
          </h3>
        </div>
        <Button size="sm" variant="outline" onClick={onNew} leading={<PlusIcon className="h-4 w-4" strokeWidth={1.8} />}>
          New
        </Button>
      </div>

      {(status === 'loading' || status === 'idle') && chats.length === 0 ? (
        <div className="space-y-px border-t border-line" aria-label="Loading conversations">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex gap-3 border-b border-line px-5 py-4">
              <Skeleton className="h-3 w-5" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-3/4" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : status === 'error' && chats.length === 0 ? (
        <Notice tone="danger" className="mx-5 text-[13px]">
          Couldn&apos;t load your conversations.{' '}
          <button type="button" onClick={onRetry} className="font-semibold underline underline-offset-2">
            Try again
          </button>
        </Notice>
      ) : chats.length === 0 ? (
        <div className="flex flex-col items-center px-8 pb-10 pt-8 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-paper-2 text-muted">
            <ChatBubbleLeftRightIcon className="h-5 w-5" strokeWidth={1.6} />
          </span>
          <p className="mt-4 font-display text-[22px] leading-tight text-ink">Nothing here yet</p>
          <p className="mt-1.5 max-w-[260px] text-[13px] leading-relaxed text-muted">
            Conversations you have with the tutor are saved here so you can pick them up later.
          </p>
        </div>
      ) : (
        <ol className="border-t border-line">
          {chats.map((chat, index) => {
            const active = chat._id === activeId;
            const confirming = confirmId === chat._id;
            return (
              <li key={chat._id} className="group/row relative border-b border-line">
                {active && <span aria-hidden className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-ink" />}
                {confirming ? (
                  <div className="flex items-center justify-between gap-3 bg-danger-soft/60 px-5 py-3.5">
                    <p className="min-w-0 truncate text-[13px] text-ink-2">
                      Delete <span className="font-medium text-ink">{chat.title}</span>?
                    </p>
                    <div className="flex shrink-0 gap-1.5">
                      <Button size="sm" variant="ghost" onClick={() => setConfirmId(null)}>
                        Cancel
                      </Button>
                      <Button size="sm" variant="danger" loading={deletingId === chat._id} onClick={() => remove(chat._id)}>
                        Delete
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className={cn('flex items-stretch transition-colors hover:bg-paper-2/60', active && 'bg-paper-2/50')}>
                    <button
                      type="button"
                      onClick={() => void open(chat._id)}
                      aria-current={active ? 'true' : undefined}
                      aria-busy={openingId === chat._id || undefined}
                      className="flex min-w-0 flex-1 items-start gap-3.5 py-3.5 pl-5 pr-2 text-left"
                    >
                      <span className="w-5 shrink-0 pt-[3px] font-mono text-[11px] tabular-nums text-faint">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-medium text-ink">{chat.title}</span>
                        <span className="mt-1 flex min-w-0 items-center gap-1.5 text-[12px] text-muted">
                          <span className="shrink-0">{relativeTime(chat.lastUpdated)}</span>
                          {chat.courseTitle && (
                            <>
                              <span aria-hidden className="text-faint">
                                ·
                              </span>
                              <span className="truncate">{chat.courseTitle}</span>
                            </>
                          )}
                        </span>
                        {rowError?.id === chat._id && (
                          <span role="alert" className="mt-1 block text-[12px] font-medium text-danger">
                            {rowError.text}
                          </span>
                        )}
                      </span>
                      {openingId === chat._id && <Spinner className="h-4 w-4 shrink-0 text-muted" label="Opening" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmId(chat._id)}
                      aria-label={`Delete conversation: ${chat.title}`}
                      className="mr-2 self-center rounded-full p-2 text-faint transition-[color,background-color,opacity] hover:bg-paper-2 hover:text-danger sm:opacity-0 sm:focus-visible:opacity-100 sm:group-hover/row:opacity-100"
                    >
                      <TrashIcon className="h-4 w-4" strokeWidth={1.6} />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
