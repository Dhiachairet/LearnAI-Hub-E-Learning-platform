import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

/**
 * The standard surface: card colour, hairline border, 16px radius, no shadow.
 * `tone="tint"` gives a flat paper-2 tile; `tone="night"` a dark tile.
 */
export function Panel({
  tone = 'card',
  padded = true,
  interactive = false,
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & {
  tone?: 'card' | 'tint' | 'night' | 'plain';
  padded?: boolean;
  /** Hover state for clickable panels */
  interactive?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-2xl',
        tone === 'card' && 'border border-line bg-card',
        tone === 'tint' && 'bg-paper-2',
        tone === 'night' && 'on-night border border-night-line bg-night-2 text-bone',
        tone === 'plain' && 'border border-line',
        padded && 'p-5 sm:p-6',
        interactive &&
          'cursor-pointer transition-[border-color,transform,background-color] duration-300 ease-out hover:-translate-y-0.5 hover:border-line-strong',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

/** Title row for a Panel: eyebrow + heading on the left, actions on the right. */
export function PanelHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mb-5 flex flex-wrap items-end justify-between gap-3', className)}>
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-1.5 text-muted">{eyebrow}</p>}
        <h2 className="text-lg font-semibold tracking-tight text-ink">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Thin horizontal rule in the line colour. */
export function Rule({ className }: { className?: string }) {
  return <hr className={cn('border-0 border-t border-line', className)} />;
}
