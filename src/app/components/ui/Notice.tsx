import {
  CheckCircleIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
  XCircleIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

const tones = {
  info: { box: 'border-info/25 bg-info-soft text-info', Icon: InformationCircleIcon },
  success: { box: 'border-success/25 bg-success-soft text-success', Icon: CheckCircleIcon },
  warning: { box: 'border-warning/25 bg-warning-soft text-warning', Icon: ExclamationTriangleIcon },
  danger: { box: 'border-danger/25 bg-danger-soft text-danger', Icon: XCircleIcon },
};

/** Inline message for form results and page-level errors. */
export function Notice({
  tone = 'info',
  title,
  children,
  onDismiss,
  className,
}: {
  tone?: keyof typeof tones;
  title?: ReactNode;
  children?: ReactNode;
  onDismiss?: () => void;
  className?: string;
}) {
  const { box, Icon } = tones[tone];
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-xl border px-4 py-3 text-sm', box, className)}>
      <Icon className="mt-0.5 h-[18px] w-[18px] shrink-0" strokeWidth={1.7} />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && 'mt-0.5', 'opacity-90')}>{children}</div>}
      </div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="-mr-1 -mt-0.5 self-start rounded-full p-1 opacity-70 hover:opacity-100">
          <XMarkIcon className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
