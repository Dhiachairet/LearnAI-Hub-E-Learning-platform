'use client';

import { motion } from 'motion/react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type SegmentedItem<T extends string> = {
  value: T;
  label: ReactNode;
  count?: number;
};

/**
 * Pill tabs with a sliding active indicator (spring). Works as tabs or as a
 * filter control. Scrolls horizontally on small screens.
 */
export function SegmentedTabs<T extends string>({
  items,
  value,
  onChange,
  tone = 'paper',
  size = 'md',
  className,
  ariaLabel,
}: {
  items: SegmentedItem<T>[];
  value: T;
  onChange: (value: T) => void;
  tone?: 'paper' | 'night';
  size?: 'sm' | 'md';
  className?: string;
  ariaLabel?: string;
}) {
  const layoutId = useId();
  const listRef = useRef<HTMLDivElement>(null);

  // Keep the active tab visible when the list scrolls horizontally (e.g. a
  // deep-linked filter on mobile). Scrolls only the list, never the page.
  useEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!list || !active) return;
    const left = active.offsetLeft - list.offsetLeft;
    const right = left + active.offsetWidth;
    if (left < list.scrollLeft || right > list.scrollLeft + list.clientWidth) {
      list.scrollTo({ left: Math.max(0, left - 16), behavior: 'smooth' });
    }
  }, [value]);

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'scrollbar-none inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full p-1',
        tone === 'paper' ? 'border border-line bg-card' : 'border border-night-line bg-night-2',
        className,
      )}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              'relative shrink-0 rounded-full font-medium transition-colors duration-200',
              size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-[13px]',
              tone === 'paper'
                ? active
                  ? 'text-paper'
                  : 'text-muted hover:text-ink'
                : active
                  ? 'text-brand-fg'
                  : 'text-bone-muted hover:text-bone',
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className={cn('absolute inset-0 rounded-full', tone === 'paper' ? 'bg-ink' : 'bg-brand')}
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {item.label}
              {item.count !== undefined && (
                <span
                  className={cn(
                    'font-mono text-[10px] tabular-nums',
                    active ? 'opacity-70' : 'opacity-60',
                  )}
                >
                  {item.count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
