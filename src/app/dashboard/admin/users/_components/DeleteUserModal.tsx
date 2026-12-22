'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Avatar, Button, Modal, Notice } from '@/app/components/ui';
import { RoleBadge } from './RoleBadge';
import { plural, type AdminUser } from './types';

/**
 * Confirmation for deleting an account. The API refuses (409) while the user
 * still owns courses; that message is shown here as returned.
 */
export function DeleteUserModal({
  open,
  user,
  onClose,
  onConfirm,
}: {
  open: boolean;
  user: AdminUser | null;
  onClose: () => void;
  onConfirm: (user: AdminUser) => Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const session = open ? (user?._id ?? null) : null;
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  if (session !== openedFor) {
    setOpenedFor(session);
    if (session) setError(null);
  }

  const confirm = async () => {
    if (!user || deleting) return;
    setError(null);
    setDeleting(true);
    try {
      await onConfirm(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete this account. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      dismissible={!deleting}
      eyebrow="Delete account"
      title="Delete this user?"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="danger" onClick={confirm} loading={deleting}>
            Delete account
          </Button>
        </>
      }
    >
      {user && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-xl border border-line bg-paper/60 p-3">
            <Avatar name={user.name} size="md" tone="paper" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-ink">{user.name || 'Unnamed user'}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
            <RoleBadge role={user.role} />
          </div>

          <p className="text-sm leading-relaxed text-muted">
            This permanently removes the account together with its enrollments, quiz attempts and tutor chats.
            Certificates that were already issued stay valid. This can&apos;t be undone.
          </p>

          {user.coursesCreated > 0 && !error && (
            <Notice tone="warning" title={`Owns ${plural(user.coursesCreated, 'course')}`}>
              Accounts that still own courses can&apos;t be deleted. Remove their courses in{' '}
              <Link href="/dashboard/admin/courses" className="font-medium underline underline-offset-2">
                Courses
              </Link>{' '}
              first.
            </Notice>
          )}

          {error && (
            <Notice tone="danger" title="Not deleted">
              {error}
            </Notice>
          )}
        </div>
      )}
    </Modal>
  );
}
