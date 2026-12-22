'use client';

import { PencilSquareIcon, TrashIcon } from '@heroicons/react/24/outline';
import { Avatar, Badge, Button, Skeleton } from '@/app/components/ui';
import { RoleBadge } from './RoleBadge';
import { activitySummary, formatJoined, type AdminUser } from './types';

type RowActions = {
  selfId?: string;
  onEdit: (user: AdminUser) => void;
  onDelete: (user: AdminUser) => void;
};

function Actions({ user, selfId, onEdit, onDelete }: RowActions & { user: AdminUser }) {
  const isSelf = user._id === selfId;
  const label = user.name || user.email;
  return (
    <div className="flex items-center justify-end gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => onEdit(user)}
        aria-label={`Edit ${label}`}
        title="Edit details and role"
      >
        <PencilSquareIcon className="h-[18px] w-[18px]" strokeWidth={1.6} />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => onDelete(user)}
        disabled={isSelf}
        aria-label={isSelf ? "You can't delete your own account" : `Delete ${label}`}
        title={isSelf ? "You can't delete your own account" : 'Delete account'}
        className="hover:bg-danger-soft hover:text-danger"
      >
        <TrashIcon className="h-[18px] w-[18px]" strokeWidth={1.6} />
      </Button>
    </div>
  );
}

function Identity({ user, isSelf }: { user: AdminUser; isSelf: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={user.name || user.email} size="sm" tone={isSelf ? 'brand' : 'paper'} />
      <div className="min-w-0">
        <p className="flex min-w-0 items-center gap-2">
          <span className="truncate font-medium text-ink">{user.name || 'Unnamed user'}</span>
          {isSelf && (
            <Badge tone="outline" mono className="shrink-0">
              You
            </Badge>
          )}
        </p>
        <p className="truncate text-xs text-muted">{user.email}</p>
      </div>
    </div>
  );
}

/** Hairline table on md+, stacked rows on phones. */
export function UsersTable({ users, ...actions }: RowActions & { users: AdminUser[] }) {
  return (
    <>
      <table className="hidden w-full table-fixed text-left md:table">
        <colgroup>
          <col />
          <col className="w-[128px]" />
          <col className="w-[22%]" />
          <col className="w-[120px]" />
          <col className="w-[96px]" />
        </colgroup>
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className="eyebrow px-5 py-3 font-normal text-muted lg:px-6">
              User
            </th>
            <th scope="col" className="eyebrow px-3 py-3 font-normal text-muted">
              Role
            </th>
            <th scope="col" className="eyebrow px-3 py-3 font-normal text-muted">
              Activity
            </th>
            <th scope="col" className="eyebrow px-3 py-3 font-normal text-muted">
              Joined
            </th>
            <th scope="col" className="px-5 py-3 lg:px-6">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {users.map((user) => {
            const isSelf = user._id === actions.selfId;
            return (
              <tr key={user._id} className="transition-colors hover:bg-paper-2/60">
                <td className="px-5 py-3.5 lg:px-6">
                  <Identity user={user} isSelf={isSelf} />
                </td>
                <td className="px-3 py-3.5">
                  <RoleBadge role={user.role} />
                </td>
                <td className="truncate px-3 py-3.5 text-sm text-muted">{activitySummary(user)}</td>
                <td className="px-3 py-3.5 font-mono text-xs tabular-nums text-muted">
                  {user.createdAt ? <time dateTime={user.createdAt}>{formatJoined(user.createdAt)}</time> : '—'}
                </td>
                <td className="px-5 py-3.5 lg:px-6">
                  <Actions user={user} {...actions} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <ul className="divide-y divide-line md:hidden">
        {users.map((user) => {
          const isSelf = user._id === actions.selfId;
          return (
            <li key={user._id} className="px-4 py-4">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <Identity user={user} isSelf={isSelf} />
                </div>
                <Actions user={user} {...actions} />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 pl-11 text-xs text-muted">
                <RoleBadge role={user.role} />
                <span>{activitySummary(user)}</span>
                <span className="font-mono tabular-nums">Joined {formatJoined(user.createdAt)}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function UsersTableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <ul aria-busy="true" aria-label="Loading users" className="divide-y divide-line">
      {Array.from({ length: rows }).map((_, i) => (
        <li key={i} className="flex items-center gap-3 px-4 py-4 md:px-6">
          <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-40 max-w-full" />
            <Skeleton className="h-3 w-56 max-w-full" />
          </div>
          <Skeleton className="hidden h-6 w-20 rounded-full md:block" />
          <Skeleton className="hidden h-3 w-24 md:block" />
        </li>
      ))}
    </ul>
  );
}
