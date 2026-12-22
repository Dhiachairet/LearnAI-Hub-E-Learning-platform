import { cn } from '../../lib/cn';
import { LogoMark } from './Logo';

export function Spinner({ className, label = 'Loading' }: { className?: string; label?: string }) {
  return (
    <span role="status" aria-label={label} className={cn('inline-block h-5 w-5', className)}>
      <span className="block h-full w-full animate-spin rounded-full border-2 border-current border-r-transparent opacity-70" />
    </span>
  );
}

/** Full-height loading state for pages. */
export function PageLoader({ label = 'Loading', className }: { label?: string; className?: string }) {
  return (
    <div className={cn('flex min-h-[60vh] w-full flex-col items-center justify-center gap-4', className)}>
      <div className="relative">
        <LogoMark className="h-10 w-10 animate-pulse" />
      </div>
      <p className="eyebrow text-muted">{label}…</p>
    </div>
  );
}

/** Shimmering placeholder block. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('skeleton rounded-lg', className)} />;
}
