'use client';

import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/24/outline';
import { Button } from '@/app/components/ui';
import { cn } from '@/app/lib/cn';
import { formatCount, pageWindow } from './course-utils';

export function Pagination({
  page,
  totalPages,
  total,
  pageSize,
  onChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onChange: (page: number) => void;
}) {
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <nav
      aria-label="Course pages"
      className="flex flex-col items-center gap-3 sm:flex-row sm:justify-between"
    >
      <p className="font-mono text-xs tabular-nums text-muted">
        Showing {formatCount(from)}–{formatCount(to)} of {formatCount(total)}
      </p>

      {totalPages > 1 && (
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => onChange(page - 1)}
            disabled={page <= 1}
            aria-label="Previous page"
          >
            <ChevronLeftIcon className="h-4 w-4" strokeWidth={1.8} />
          </Button>

          <span className="px-3 font-mono text-xs tabular-nums text-ink-2 sm:hidden">
            Page {page} of {totalPages}
          </span>

          <ol className="hidden items-center gap-1 sm:flex">
            {pageWindow(page, totalPages).map((item, i) =>
              item === 'gap' ? (
                <li key={`gap-${i}`} aria-hidden className="px-1 font-mono text-xs text-faint">
                  …
                </li>
              ) : (
                <li key={item}>
                  <button
                    type="button"
                    onClick={() => onChange(item)}
                    aria-current={item === page ? 'page' : undefined}
                    aria-label={`Page ${item}`}
                    className={cn(
                      'h-8 min-w-8 rounded-full px-2.5 font-mono text-xs tabular-nums transition-colors duration-200',
                      item === page ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-paper-2 hover:text-ink',
                    )}
                  >
                    {item}
                  </button>
                </li>
              ),
            )}
          </ol>

          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => onChange(page + 1)}
            disabled={page >= totalPages}
            aria-label="Next page"
          >
            <ChevronRightIcon className="h-4 w-4" strokeWidth={1.8} />
          </Button>
        </div>
      )}
    </nav>
  );
}
