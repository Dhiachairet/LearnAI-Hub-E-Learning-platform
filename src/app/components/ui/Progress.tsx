import { cn } from '../../lib/cn';

function clamp(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

/** Thin progress bar on a hairline track (ink on paper, brand on night). */
export function ProgressBar({
  value,
  className,
  tone = 'paper',
  size = 'md',
  label,
}: {
  value: number;
  className?: string;
  tone?: 'paper' | 'night';
  size?: 'sm' | 'md';
  /** Accessible label */
  label?: string;
}) {
  const v = clamp(value);
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v)}
      aria-label={label}
      className={cn(
        'w-full overflow-hidden rounded-full',
        size === 'sm' ? 'h-1' : 'h-1.5',
        tone === 'paper' ? 'bg-paper-2' : 'bg-night-3',
        className,
      )}
    >
      <div
        className={cn(
          'h-full rounded-full transition-[width] duration-700 ease-out',
          tone === 'night' ? 'bg-brand-on-night' : v >= 100 ? 'bg-success' : 'bg-ink',
        )}
        style={{ width: `${v}%` }}
      />
    </div>
  );
}

/** One segment per step — good for lessons in a course. */
export function SegmentedProgress({
  total,
  done,
  className,
  tone = 'paper',
}: {
  total: number;
  done: number;
  className?: string;
  tone?: 'paper' | 'night';
}) {
  if (total <= 0) return null;
  return (
    <div className={cn('flex w-full gap-1', className)} aria-label={`${done} of ${total} complete`}>
      {Array.from({ length: total }).map((_, i) => (
        <span
          key={i}
          className={cn(
            'h-1.5 flex-1 rounded-full transition-colors duration-500',
            i < done ? (tone === 'paper' ? 'bg-ink' : 'bg-brand-on-night') : tone === 'paper' ? 'bg-paper-2' : 'bg-night-3',
          )}
        />
      ))}
    </div>
  );
}

/** Circular progress / score gauge. */
export function ProgressRing({
  value,
  size = 56,
  stroke = 5,
  className,
  tone = 'paper',
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  className?: string;
  tone?: 'paper' | 'night';
  children?: React.ReactNode;
}) {
  const v = clamp(value);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className={cn('relative inline-flex items-center justify-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className={tone === 'paper' ? 'stroke-paper-2' : 'stroke-night-3'}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (v / 100) * c}
          className={cn(
            'transition-[stroke-dashoffset] duration-1000 ease-out',
            tone === 'night' ? 'stroke-brand-on-night' : v >= 100 ? 'stroke-success' : 'stroke-ink',
          )}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        {children ?? <span className="font-mono text-xs tabular-nums">{Math.round(v)}%</span>}
      </div>
    </div>
  );
}
