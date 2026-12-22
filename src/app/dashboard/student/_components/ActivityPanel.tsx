import Link from 'next/link';
import { ClockIcon } from '@heroicons/react/24/outline';
import { EmptyState, Panel, PanelHeader } from '@/app/components/ui';
import { cn } from '@/app/lib/cn';
import { stamp } from './format';
import type { RecentActivity } from './types';

const actionCopy: Record<RecentActivity['action'], { label: string; dot: string }> = {
  enrolled: { label: 'Enrolled', dot: 'bg-line-strong' },
  started: { label: 'Lesson finished', dot: 'bg-ink' },
  completed: { label: 'Course completed', dot: 'bg-success' },
};

/** Hairline timeline of recent learning events with mono timestamps. */
export function ActivityPanel({
  items,
  availableCourseIds,
}: {
  items: RecentActivity[];
  /** Rows only link to courses the student can still open */
  availableCourseIds: Set<string>;
}) {
  return (
    <Panel className="flex h-full flex-col">
      <PanelHeader eyebrow="Log" title="Recent activity" />
      {items.length === 0 ? (
        <EmptyState
          compact
          icon={ClockIcon}
          title="Nothing yet"
          description="Finished lessons and completed courses will show up here."
          className="flex-1"
        />
      ) : (
        <ol className="-my-1 divide-y divide-line">
          {items.map((item) => {
            const { day, time } = stamp(item.timestamp);
            const copy = actionCopy[item.action] ?? actionCopy.enrolled;
            const body = (
              <>
                <time
                  dateTime={item.timestamp}
                  className="w-12 shrink-0 pt-0.5 font-mono text-[11px] uppercase leading-[1.35] tabular-nums text-muted"
                >
                  {day}
                  <br />
                  <span className="text-faint">{time}</span>
                </time>
                <span aria-hidden className={cn('mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full', copy.dot)} />
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-sm leading-snug text-ink">{item.text}</span>
                  <span className="eyebrow mt-1.5 block text-[10px] text-muted">{copy.label}</span>
                </span>
              </>
            );
            const rowClass = '-mx-2 flex items-start gap-3 rounded-lg px-2 py-3';
            return (
              <li key={item._id}>
                {availableCourseIds.has(item.courseId) ? (
                  <Link
                    href={`/courses/${item.courseId}`}
                    className={cn(rowClass, 'transition-colors hover:bg-paper-2/60')}
                  >
                    {body}
                  </Link>
                ) : (
                  <div className={rowClass}>{body}</div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}
