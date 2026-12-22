import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

/** Small uppercase mono label, optionally numbered: "01 — Courses". */
export function Eyebrow({
  children,
  index,
  tone = 'muted',
  className,
}: {
  children: ReactNode;
  index?: string | number;
  tone?: 'muted' | 'ink' | 'brand' | 'bone';
  className?: string;
}) {
  return (
    <p
      className={cn(
        'eyebrow inline-flex items-center gap-2',
        tone === 'muted' && 'text-muted',
        tone === 'ink' && 'text-ink',
        tone === 'brand' && 'text-brand-on-night',
        tone === 'bone' && 'text-bone-muted',
        className,
      )}
    >
      {index !== undefined && (
        <>
          <span>{typeof index === 'number' ? String(index).padStart(2, '0') : index}</span>
          <span aria-hidden className="h-px w-5 bg-current opacity-50" />
        </>
      )}
      {children}
    </p>
  );
}

/** Serif display heading. Wrap a word in <em> for the italic accent. */
export function DisplayHeading({
  as: Tag = 'h2',
  size = 'lg',
  className,
  children,
}: {
  as?: 'h1' | 'h2' | 'h3' | 'p';
  size?: 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag
      className={cn(
        'font-display leading-[0.95] [&_em]:italic',
        size === 'md' && 'text-3xl sm:text-4xl',
        size === 'lg' && 'text-4xl sm:text-5xl lg:text-[56px]',
        size === 'xl' && 'text-5xl sm:text-6xl lg:text-[80px]',
        size === '2xl' && 'text-[56px] sm:text-7xl lg:text-[112px]',
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/**
 * Header for app pages (dashboards, catalog): eyebrow, serif title,
 * description and right-aligned actions.
 */
export function PageHeader({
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
    <header className={cn('flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-3 text-muted">{eyebrow}</p>}
        <h1 className="font-display text-4xl leading-[0.95] text-ink sm:text-5xl [&_em]:italic">{title}</h1>
        {description && <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
