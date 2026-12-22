import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type BadgeTone =
  | 'neutral'
  | 'outline'
  | 'ink'
  | 'brand'
  | 'ember'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'night';

const tones: Record<BadgeTone, string> = {
  neutral: 'bg-paper-2 text-ink-2',
  outline: 'border border-line-strong text-ink-2',
  ink: 'bg-ink text-paper',
  brand: 'bg-brand text-brand-fg',
  ember: 'bg-ember-soft text-ember-ink',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  info: 'bg-info-soft text-info',
  night: 'border border-night-line bg-night-2 text-bone',
};

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: BadgeTone;
  /** Small coloured dot before the label */
  dot?: boolean;
  /** Mono uppercase style for metadata labels */
  mono?: boolean;
  icon?: ReactNode;
};

export function Badge({ tone = 'neutral', dot, mono, icon, className, children, ...rest }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 leading-none',
        mono ? 'eyebrow text-[10px]' : 'text-xs font-medium',
        tones[tone],
        className,
      )}
      {...rest}
    >
      {dot && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />}
      {icon}
      {children}
    </span>
  );
}

/** Consistent tone for course difficulty levels. */
export function levelTone(level?: string): BadgeTone {
  switch ((level || '').toLowerCase()) {
    case 'beginner':
      return 'success';
    case 'intermediate':
      return 'warning';
    case 'advanced':
      return 'ember';
    default:
      return 'neutral';
  }
}

export function LevelBadge({ level, className }: { level?: string; className?: string }) {
  if (!level) return null;
  const label = level.charAt(0).toUpperCase() + level.slice(1).toLowerCase();
  return (
    <Badge tone={levelTone(level)} dot className={className}>
      {label}
    </Badge>
  );
}

/** Consistent tone for course moderation statuses. */
export function statusTone(status?: string): BadgeTone {
  switch ((status || '').toLowerCase()) {
    case 'approved':
    case 'published':
    case 'completed':
      return 'success';
    case 'pending':
      return 'warning';
    case 'rejected':
    case 'reported':
      return 'danger';
    case 'draft':
      return 'outline';
    default:
      return 'neutral';
  }
}
