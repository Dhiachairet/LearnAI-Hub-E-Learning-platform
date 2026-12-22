'use client';

import { useState } from 'react';
import { TrashIcon } from '@heroicons/react/24/outline';
import { Button, Modal, Notice } from '@/app/components/ui';
import { plural, type InstructorCourse } from './course-model';

/** Confirmation dialog for deleting a course. Mount with a fresh key per course. */
export function DeleteCourseModal({
  open,
  course,
  onClose,
  onConfirm,
}: {
  open: boolean;
  /** Kept while closing so the dialog content doesn't vanish mid-animation */
  course: InstructorCourse | null;
  onClose: () => void;
  /** Resolves when deleted; throws an Error with a readable message otherwise. */
  onConfirm: (course: InstructorCourse) => Promise<void>;
}) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (!course || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      await onConfirm(course);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the course. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal
      open={open && Boolean(course)}
      onClose={onClose}
      size="sm"
      dismissible={!deleting}
      eyebrow="Delete course"
      title="Delete this course?"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={deleting}>
            Keep it
          </Button>
          <Button
            variant="danger"
            onClick={confirm}
            loading={deleting}
            leading={<TrashIcon className="h-4 w-4" strokeWidth={1.7} />}
          >
            Delete course
          </Button>
        </>
      }
    >
      {course && (
        <div className="space-y-4">
          <p className="text-[15px] leading-relaxed text-ink-2">
            <span className="font-semibold text-ink">{course.title}</span> will be removed for good, along with its
            materials and quiz. This can&apos;t be undone.
          </p>
          {course.studentsEnrolled > 0 && (
            <Notice tone="warning">
              {plural(course.studentsEnrolled, 'student is', 'students are')} enrolled. They will lose access, and
              their progress and quiz attempts are deleted too.
            </Notice>
          )}
          {error && <Notice tone="danger">{error}</Notice>}
        </div>
      )}
    </Modal>
  );
}
