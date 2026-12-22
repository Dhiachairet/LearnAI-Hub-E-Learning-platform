import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageLoader } from '@/app/components/ui';
import CourseModeration from './_components/CourseModeration';

export const metadata: Metadata = {
  title: 'Course moderation',
};

// CourseModeration reads ?status= with useSearchParams, which needs a Suspense boundary.
export default function AdminCoursesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-paper">
          <PageLoader label="Loading courses" />
        </div>
      }
    >
      <CourseModeration />
    </Suspense>
  );
}
