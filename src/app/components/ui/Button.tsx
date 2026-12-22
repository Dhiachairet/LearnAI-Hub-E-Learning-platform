import Link from 'next/link';
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type ButtonVariant =
  | 'primary' // ink pill — default call to action on paper
  | 'accent' // brand pill — the one loudest action on a screen
  | 'outline' // hairline pill
  | 'ghost' // text button with hover tint
  | 'danger' // destructive
  | 'night' // bone pill for use on night (dark) bands
  | 'night-outline'; // hairline pill on night bands

export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm';

const base =
  'relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium ' +
  'transition-[background-color,color,border-color,box-shadow,transform] duration-200 ease-out ' +
  'active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2';

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-ink text-paper shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] hover:bg-ink-2 focus-visible:outline-ink',
  accent:
    'bg-brand text-brand-fg shadow-[inset_0_1px_0_rgb(255_255_255/0.5),0_1px_0_rgb(14_27_51/0.08)] hover:bg-brand-strong focus-visible:outline-ink',
  outline:
    'border border-line-strong bg-card/60 text-ink hover:border-ink hover:bg-card focus-visible:outline-ink',
  ghost: 'text-ink-2 hover:bg-paper-2 hover:text-ink focus-visible:outline-ink',
  danger:
    'bg-danger text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.15)] hover:bg-[#a32621] focus-visible:outline-danger',
  night:
    'bg-bone text-night shadow-[inset_0_1px_0_rgb(255_255_255/0.6)] hover:bg-white focus-visible:outline-brand-on-night',
  'night-outline':
    'border border-night-line text-bone hover:border-bone-muted hover:bg-night-3 focus-visible:outline-brand-on-night',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3.5 text-[13px]',
  md: 'h-10 px-5 text-sm',
  lg: 'h-12 px-7 text-[15px]',
  icon: 'h-10 w-10',
  'icon-sm': 'h-8 w-8',
};

export function buttonClasses(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  className?: string,
) {
  return cn(base, variants[variant], sizes[size], className);
}

type CommonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  /** Icon rendered before the label */
  leading?: ReactNode;
  /** Icon rendered after the label */
  trailing?: ReactNode;
  className?: string;
  children?: ReactNode;
};

export type ButtonProps = CommonProps & ButtonHTMLAttributes<HTMLButtonElement>;

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, leading, trailing, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses(variant, size, className)}
      {...rest}
    >
      {loading ? <ButtonSpinner /> : leading}
      {children}
      {!loading && trailing}
    </button>
  );
});

export type ButtonLinkProps = CommonProps & {
  href: string;
  target?: string;
  rel?: string;
  prefetch?: boolean;
  onClick?: () => void;
  'aria-label'?: string;
};

/** A link styled as a button. Uses next/link for internal routes. */
export function ButtonLink({
  href,
  variant = 'primary',
  size = 'md',
  leading,
  trailing,
  className,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <Link href={href} className={buttonClasses(variant, size, className)} {...rest}>
      {leading}
      {children}
      {trailing}
    </Link>
  );
}

function ButtonSpinner() {
  return (
    <span
      aria-hidden
      className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent opacity-80"
    />
  );
}
