import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

/**
 * Infinite horizontal marquee (CSS only). Children are rendered twice and the
 * track slides by 50%, so the loop is seamless. Pauses on hover.
 */
export function Marquee({
  children,
  className,
  trackClassName,
  duration = 40,
  reverse = false,
  fade = true,
}: {
  children: ReactNode;
  className?: string;
  trackClassName?: string;
  /** Seconds for one full loop */
  duration?: number;
  reverse?: boolean;
  fade?: boolean;
}) {
  return (
    <div className={cn('group relative flex overflow-hidden', fade && 'mask-fade-x', className)}>
      <div
        className={cn(
          'flex w-max shrink-0 animate-marquee items-center group-hover:[animation-play-state:paused]',
          reverse && '[animation-direction:reverse]',
          trackClassName,
        )}
        style={{ ['--marquee-duration' as string]: `${duration}s` }}
      >
        <div className="flex shrink-0 items-center">{children}</div>
        <div className="flex shrink-0 items-center" aria-hidden>
          {children}
        </div>
      </div>
    </div>
  );
}

/** Small eight-point asterisk used as a separator in marquees and lists. */
export function Asterisk({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('h-4 w-4 shrink-0', className)} aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4" />
    </svg>
  );
}
