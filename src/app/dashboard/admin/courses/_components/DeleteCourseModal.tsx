'use client';

import { TrashIcon } from '@heroicons/react/24/outline';
import { Button, Modal, Notice } from '@/app/components/ui';
import { plural, studentsOf, type AdminCourse } from './course-utils';

export function DeleteCourseModal({
  course,
  deleting,
  error,
  onCancel,
  onConfirm,
}: {
  course: AdminCourse | null;
  deleting: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const students = course ? studentsOf(course) : 0;

  return (
    <Modal
      open={Boolean(course)}
      onClose={onCancel}
      size="sm"
      eyebrow="Delete course"
      title="Delete this course?"
      dismissible={!deleting}
      footer={
        <>
          <Button variant="outline" onClick={onCancel} disabled={deleting}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={onConfirm}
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
          {error && (
            <Notice tone="danger" title="Couldn't delete the course">
              {error}
            </Notice>
          )}
          <p className="text-[15px] leading-relaxed text-ink-2">
            <span className="font-medium text-ink">“{course.title}”</span> will be removed permanently
            {students > 0 ? (
              <>, together with its {plural(students, 'enrollment')} and the quiz attempts that go with them</>
            ) : null}
            . This can&apos;t be undone.
          </p>
          {course.status === 'approved' && (
            <p className="text-sm leading-relaxed text-muted">
              It&apos;s live in the catalog right now. If you only want to hide it, unpublish it instead.
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}
