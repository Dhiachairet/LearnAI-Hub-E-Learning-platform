'use client';

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentType,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
  type SVGProps,
} from 'react';
import { ArrowUpTrayIcon } from '@heroicons/react/24/outline';
import { buttonClasses, ProgressBar } from '@/app/components/ui';
import { cn } from '@/app/lib/cn';
import { uploadCourseFile, type UploadedFile, type UploadKind } from '@/app/lib/upload-client';

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

const focusRing =
  'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink';

/**
 * Wraps uploadCourseFile with progress + error state. Results that arrive
 * after the component unmounts are dropped.
 */
export function useUploader() {
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const upload = useCallback(async (file: File, kind: UploadKind): Promise<UploadedFile | null> => {
    setError(null);
    setProgress(0);
    try {
      const result = await uploadCourseFile(file, kind, (p) => {
        if (alive.current) setProgress(Math.min(100, Math.round(p)));
      });
      if (!alive.current) return null;
      setProgress(null);
      return result;
    } catch (err) {
      if (alive.current) {
        setProgress(null);
        setError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
      }
      return null;
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return { uploading: progress !== null, progress: progress ?? 0, error, clearError, upload };
}

function useDropTarget(disabled: boolean | undefined, onFile: (file: File) => void) {
  const [over, setOver] = useState(false);
  return {
    over,
    handlers: {
      onDragOver: (e: DragEvent<HTMLElement>) => {
        if (disabled) return;
        e.preventDefault();
        setOver(true);
      },
      onDragLeave: (e: DragEvent<HTMLElement>) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      },
      onDrop: (e: DragEvent<HTMLElement>) => {
        e.preventDefault();
        setOver(false);
        if (disabled) return;
        const file = e.dataTransfer.files?.[0];
        if (file) onFile(file);
      },
    },
  };
}

/** Dashed drop zone that is also a file picker (a real label + input). */
export function FileDrop({
  accept,
  disabled,
  onFile,
  icon: IconCmp = ArrowUpTrayIcon,
  title,
  hint,
  compact,
  invalid,
  id,
  className,
}: {
  accept: string;
  disabled?: boolean;
  onFile: (file: File) => void;
  icon?: Icon;
  title: ReactNode;
  hint?: ReactNode;
  compact?: boolean;
  invalid?: boolean;
  id?: string;
  className?: string;
}) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const { over, handlers } = useDropTarget(disabled, onFile);

  return (
    <label
      htmlFor={inputId}
      {...handlers}
      className={cn(
        'relative flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-card px-4 text-center',
        'transition-colors duration-200 hover:border-ink hover:bg-paper-2/50',
        focusRing,
        compact ? 'py-5' : 'py-8 sm:py-10',
        invalid ? 'border-danger' : 'border-line-strong',
        over && 'border-ink bg-brand-soft',
        disabled && 'pointer-events-none opacity-60',
        className,
      )}
    >
      <input
        id={inputId}
        type="file"
        accept={accept}
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onFile(file);
        }}
      />
      <span className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-paper text-ink-2">
        <IconCmp className="h-5 w-5" strokeWidth={1.6} />
      </span>
      <span className="text-sm font-medium text-ink">{title}</span>
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
}

/** Small outline button that opens a file picker ("Replace"). */
export function FilePickButton({
  accept,
  disabled,
  onFile,
  children,
  leading,
}: {
  accept: string;
  disabled?: boolean;
  onFile: (file: File) => void;
  children: ReactNode;
  leading?: ReactNode;
}) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={cn(
        buttonClasses('outline', 'sm'),
        'cursor-pointer',
        focusRing,
        disabled && 'pointer-events-none opacity-45',
      )}
    >
      <input
        id={id}
        type="file"
        accept={accept}
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onFile(file);
        }}
      />
      {leading}
      {children}
    </label>
  );
}

export function UploadProgress({ progress, label }: { progress: number; label: string }) {
  return (
    <div className="space-y-2" aria-live="polite">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="text-ink-2">{label}</span>
        <span className="font-mono tabular-nums text-muted">{progress > 0 ? `${progress}%` : 'Starting…'}</span>
      </div>
      <ProgressBar value={Math.max(progress, 4)} size="sm" label={label} />
    </div>
  );
}

/** Radio group rendered as pills. Uses real radio inputs for keyboard + screen readers. */
export function ChoicePills<T extends string>({
  name,
  legend,
  hideLegend,
  value,
  onChange,
  options,
  disabled,
  className,
}: {
  name?: string;
  legend?: ReactNode;
  /** Keep the legend for screen readers only */
  hideLegend?: boolean;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: ReactNode; icon?: Icon }[];
  disabled?: boolean;
  className?: string;
}) {
  const autoName = useId();
  const groupName = name ?? autoName;
  return (
    <fieldset className={cn('min-w-0', className)} disabled={disabled}>
      {legend && (
        <legend className={hideLegend ? 'sr-only' : 'mb-1.5 block text-[13px] font-medium text-ink-2'}>{legend}</legend>
      )}
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <label
              key={option.value}
              className={cn(
                'inline-flex h-9 cursor-pointer select-none items-center gap-2 rounded-full border px-3.5 text-[13px] font-medium',
                'transition-colors duration-200',
                focusRing,
                checked
                  ? 'border-ink bg-ink text-paper'
                  : 'border-line bg-card text-ink-2 hover:border-line-strong hover:text-ink',
                disabled && 'cursor-not-allowed opacity-60',
              )}
            >
              <input
                type="radio"
                name={groupName}
                value={option.value}
                checked={checked}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              {option.icon && <option.icon className="h-4 w-4" strokeWidth={1.7} />}
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** One numbered section of the course editor: heading column + content column. */
export function EditorSection({
  id,
  index,
  title,
  description,
  children,
}: {
  id: string;
  index: number;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="grid scroll-mt-4 gap-5 border-t border-line py-7 first:border-t-0 first:pt-1 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-10"
    >
      <div>
        <p className="eyebrow text-muted">{String(index).padStart(2, '0')}</p>
        <h3 id={`${id}-title`} className="mt-2 font-display text-2xl leading-none text-ink">
          {title}
        </h3>
        {description && <p className="mt-2 text-sm leading-relaxed text-muted">{description}</p>}
      </div>
      <div className="min-w-0 space-y-5">{children}</div>
    </section>
  );
}

/** Prevents Enter in a builder input from submitting the whole course form. */
export function preventEnterSubmit(e: KeyboardEvent<HTMLInputElement>) {
  if (e.key === 'Enter') e.preventDefault();
}
