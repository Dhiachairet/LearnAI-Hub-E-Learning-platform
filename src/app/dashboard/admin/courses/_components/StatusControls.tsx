'use client';

import { Badge, Button, statusTone, type ButtonSize } from '@/app/components/ui';
import {
  STATUS_ACTIONS,
  rowActionVariant,
  statusLabel,
  type AdminCourse,
  type BusyKind,
  type CourseStatus,
} from './course-utils';

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge tone={statusTone(status)} dot className={className}>
      {statusLabel(status)}
    </Badge>
  );
}

/**
 * The contextual approve / reject / unpublish / re-approve buttons for a
 * course. `loud` uses the brand accent for the positive action (modal footer).
 */
export function StatusActions({
  course,
  busy,
  onChangeStatus,
  size = 'sm',
  loud = false,
}: {
  course: AdminCourse;
  busy?: BusyKind;
  onChangeStatus: (course: AdminCourse, to: CourseStatus) => void;
  size?: ButtonSize;
  loud?: boolean;
}) {
  const actions = STATUS_ACTIONS[course.status] ?? [];
  return (
    <>
      {actions.map((action) => (
        <Button
          key={action.to}
          size={size}
          variant={loud && action.primary ? 'accent' : rowActionVariant(action)}
          loading={busy === action.to}
          disabled={Boolean(busy)}
          onClick={() => onChangeStatus(course, action.to)}
          aria-label={`${action.label}: ${course.title}`}
        >
          {action.label}
        </Button>
      ))}
    </>
  );
}
