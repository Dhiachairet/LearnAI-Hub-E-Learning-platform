'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { BookOpenIcon } from '@heroicons/react/24/outline';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import CertificateViewer from '../../components/Certificate';
import { Button, ButtonLink, EmptyState, Notice, PageLoader } from '../../components/ui';
import { CourseOverview } from './_components/CourseOverview';
import { CoursePlayer } from './_components/CoursePlayer';
import { useCourseLearning } from './_components/use-course-learning';
import type { QuizSubmission } from './_components/types';

type Flash = { tone: 'success' | 'danger' | 'info'; text: string } | null;

export default function CoursePage() {
  const params = useParams<{ id: string }>();
  const courseId = typeof params?.id === 'string' ? params.id : '';
  const learning = useCourseLearning(courseId);
  const { course, courseStatus, enrollStatus, fetchCertificate, completeMaterial, submitQuiz, enroll } = learning;

  const [previewing, setPreviewing] = useState(false);
  const [certificateOpen, setCertificateOpen] = useState(false);
  const [flash, setFlash] = useState<Flash>(null);

  useEffect(() => {
    if (course?.title) document.title = `${course.title} · LearnAI Hub`;
  }, [course?.title]);

  useEffect(() => {
    if (!flash || flash.tone === 'danger') return;
    const timer = window.setTimeout(() => setFlash(null), 5000);
    return () => window.clearTimeout(timer);
  }, [flash]);

  const handleEnroll = useCallback(async () => {
    if (await enroll()) {
      setFlash({ tone: 'success', text: 'You’re enrolled. Start with the first lesson whenever you’re ready.' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [enroll]);

  const handleComplete = useCallback(
    async (materialId: string) => {
      const result = await completeMaterial(materialId);
      if (result.courseCompleted) setFlash({ tone: 'success', text: 'Course complete — your certificate is ready.' });
      return result;
    },
    [completeMaterial],
  );

  const handleSubmitQuiz = useCallback(
    async (answers: number[]): Promise<QuizSubmission | { error: string }> => submitQuiz(answers),
    [submitQuiz],
  );

  const openCertificate = useCallback(async () => {
    const result = await fetchCertificate();
    if ('error' in result) {
      setFlash({ tone: 'danger', text: result.error });
      return;
    }
    setCertificateOpen(true);
  }, [fetchCertificate]);

  const notice = flash ? (
    <Notice tone={flash.tone} onDismiss={() => setFlash(null)}>
      {flash.text}
    </Notice>
  ) : null;

  const loading = courseStatus === 'loading' || (courseStatus === 'ready' && enrollStatus === 'checking');
  const inPlayer =
    courseStatus === 'ready' && course && (enrollStatus === 'enrolled' || (previewing && (learning.access.owner || learning.access.admin)));

  let content: React.ReactNode;
  if (loading) {
    content = (
      <main className="pt-28">
        <PageLoader label="Loading course" />
      </main>
    );
  } else if (courseStatus === 'error') {
    // Checked before `course`: a failed reload keeps the previous course in
    // state, and the overview would then wait on an enrolment check forever.
    content = (
      <main className="mx-auto max-w-xl px-5 pb-28 pt-36">
        <Notice tone="danger" title="We couldn’t load this course">
          Check your connection and try again.
        </Notice>
        <Button className="mt-5" onClick={learning.reload}>
          Try again
        </Button>
      </main>
    );
  } else if (courseStatus === 'not-found' || !course) {
    content = (
      <main className="mx-auto max-w-3xl px-5 pb-28 pt-36">
        <EmptyState
          icon={BookOpenIcon}
          title="Course not found"
          description="This course doesn’t exist, or it isn’t published yet."
          action={<ButtonLink href="/courses">Browse the catalogue</ButtonLink>}
        />
      </main>
    );
  } else if (inPlayer) {
    content = (
      <CoursePlayer
        course={course}
        enrollment={learning.enrollment}
        certificate={learning.certificate}
        attempts={learning.attempts}
        mode={enrollStatus === 'enrolled' ? 'learn' : 'preview'}
        completingId={learning.completingId}
        submittingQuiz={learning.submittingQuiz}
        certificateLoading={learning.certificateLoading}
        onCompleteMaterial={handleComplete}
        onSubmitQuiz={handleSubmitQuiz}
        onViewCertificate={openCertificate}
        onExitPreview={enrollStatus === 'enrolled' ? undefined : () => setPreviewing(false)}
        notice={notice}
      />
    );
  } else {
    content = (
      <CourseOverview
        course={course}
        access={learning.access}
        sessionReady={learning.sessionReady}
        user={learning.user}
        enrollStatus={enrollStatus}
        checkError={learning.checkError}
        enrolling={learning.enrolling}
        enrollError={learning.enrollError}
        onEnroll={handleEnroll}
        onRetry={learning.reload}
        onPreview={() => {
          setPreviewing(true);
          window.scrollTo({ top: 0 });
        }}
        notice={notice}
      />
    );
  }

  return (
    <div className="min-h-screen bg-paper">
      <Navbar />
      {content}
      {!inPlayer && !loading && <Footer />}
      {learning.certificate && (
        <CertificateViewer
          open={certificateOpen}
          certificate={learning.certificate}
          onClose={() => setCertificateOpen(false)}
        />
      )}
    </div>
  );
}
