import type { ComponentType, ReactNode, SVGProps } from 'react';
import { cn } from '../../lib/cn';

export type StatItem = {
  label: ReactNode;
  value: ReactNode;
  /** Small note under the value, e.g. "+3 this week" */
  hint?: ReactNode;
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
};

/**
 * "Ledger" strip of key numbers: oversized serif numerals separated by
 * hairlines. Collapses to a 2-column grid on small screens.
 */
export function StatStrip({
  items,
  tone = 'paper',
  className,
}: {
  items: StatItem[];
  tone?: 'paper' | 'night';
  className?: string;
}) {
  const cols =
    items.length >= 5
      ? 'lg:grid-cols-5'
      : items.length === 4
        ? 'lg:grid-cols-4'
        : items.length === 3
          ? 'lg:grid-cols-3'
          : items.length === 2
            ? 'lg:grid-cols-2'
            : '';
  const oddCount = items.length % 2 === 1;
  return (
    <dl
      className={cn(
        'grid grid-cols-2 overflow-hidden rounded-2xl border',
        cols,
        tone === 'paper' ? 'border-line bg-card' : 'border-night-line bg-night-2 text-bone',
        className,
      )}
    >
      {items.map((item, i) => (
        <div
          key={i}
          className={cn(
            'relative flex flex-col justify-between gap-6 p-5 sm:p-6',
            tone === 'paper' ? 'border-line' : 'border-night-line',
            // hairlines between cells in both layouts
            i % 2 === 1 && 'border-l',
            i >= 2 && 'border-t lg:border-t-0',
            i > 0 && 'lg:border-l',
            // an odd last cell spans both columns on small screens
            oddCount && i === items.length - 1 && i > 0 && 'col-span-2 border-l-0 lg:col-span-1 lg:border-l',
          )}
        >
          <dt
            className={cn(
              'eyebrow flex items-center gap-2',
              tone === 'paper' ? 'text-muted' : 'text-bone-muted',
            )}
          >
            {item.icon && <item.icon className="h-3.5 w-3.5" strokeWidth={1.8} />}
            {item.label}
          </dt>
          <dd>
            <span className="font-display block text-5xl leading-none tabular-nums sm:text-[56px]">{item.value}</span>
            {item.hint && (
              <span className={cn('mt-2 block text-xs', tone === 'paper' ? 'text-muted' : 'text-bone-muted')}>
                {item.hint}
              </span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
