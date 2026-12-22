import Link from 'next/link';
import { cn } from '../../lib/cn';

/** Brand tile with an asterisk — the LearnAI Hub mark. Colours follow the theme tokens. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('h-8 w-8 shrink-0', className)} aria-hidden>
      <rect width="32" height="32" rx="9" fill="var(--color-brand)" />
      <g stroke="var(--color-brand-fg)" strokeWidth="2.6" strokeLinecap="round">
        <path d="M16 8.5v15" />
        <path d="m9.5 12.25 13 7.5" />
        <path d="m9.5 19.75 13-7.5" />
      </g>
    </svg>
  );
}

/** Mark + wordmark. `tone="night"` for dark backgrounds. */
export function Logo({
  href = '/',
  tone = 'paper',
  className,
  showWordmark = true,
}: {
  href?: string | null;
  tone?: 'paper' | 'night';
  className?: string;
  showWordmark?: boolean;
}) {
  const content = (
    <>
      <LogoMark className="h-7 w-7 transition-transform duration-500 ease-out group-hover:rotate-[60deg]" />
      {showWordmark && (
        <span
          className={cn(
            'flex items-baseline gap-1 text-[17px] font-semibold tracking-tight',
            tone === 'night' ? 'text-bone' : 'text-ink',
          )}
        >
          LearnAI
          <span className="font-display text-[19px] italic font-normal">Hub</span>
        </span>
      )}
    </>
  );

  if (href === null) {
    return <span className={cn('group inline-flex items-center gap-2.5', className)}>{content}</span>;
  }

  return (
    <Link href={href} aria-label="LearnAI Hub home" className={cn('group inline-flex items-center gap-2.5', className)}>
      {content}
    </Link>
  );
}
