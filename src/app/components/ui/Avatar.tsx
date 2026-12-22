import { cn } from '../../lib/cn';

export function initials(name?: string | null) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const letters = parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[parts.length - 1][0];
  return letters.toUpperCase();
}

const tones = {
  ink: 'bg-ink text-paper',
  brand: 'bg-brand text-brand-fg',
  paper: 'bg-paper-2 text-ink-2 border border-line',
  night: 'bg-night-3 text-bone border border-night-line',
};

export function Avatar({
  name,
  size = 'md',
  tone = 'ink',
  className,
}: {
  name?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  tone?: keyof typeof tones;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center rounded-full font-mono font-medium tracking-tight',
        size === 'xs' && 'h-6 w-6 text-[9px]',
        size === 'sm' && 'h-8 w-8 text-[11px]',
        size === 'md' && 'h-10 w-10 text-xs',
        size === 'lg' && 'h-14 w-14 text-base',
        tones[tone],
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
