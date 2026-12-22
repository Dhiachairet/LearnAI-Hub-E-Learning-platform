'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  AcademicCapIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ChatBubbleLeftRightIcon,
  CheckBadgeIcon,
  CheckIcon,
  ChevronDownIcon,
  LockClosedIcon,
} from '@heroicons/react/24/outline';
import { cn } from '@/app/lib/cn';
import { openTutor, setTutorFocus } from '@/app/components/chatbot/events';
import {
  Avatar,
  Badge,
  Button,
  ButtonLink,
  Eyebrow,
  LevelBadge,
  Notice,
  Panel,
  ProgressBar,
  ProgressRing,
} from '@/app/components/ui';
import { MaterialViewer, OpenInNewTab } from './MaterialViewer';
import { QuizPanel } from './QuizPanel';
import { formatDate, learningState, materialMeta, pad, passMark, plural, safeUrl } from './materials';
import type { CertificateData, CourseDetail, Enrollment, QuizAttemptSummary, QuizSubmission } from './types';

type Step = { kind: 'material'; index: number } | { kind: 'quiz' } | { kind: 'finish' };

const sameStep = (a: Step, b: Step) =>
  a.kind === b.kind && (a.kind !== 'material' || (b.kind === 'material' && a.index === b.index));

export interface CoursePlayerProps {
  course: CourseDetail;
  enrollment: Enrollment | null;
  /** The student's certificate, if one was issued (it counts as completed). */
  certificate?: CertificateData | null;
  attempts: QuizAttemptSummary[];
  /** `preview`: owner/admin browsing the lessons — nothing is tracked. */
  mode: 'learn' | 'preview';
  completingId: string | null;
  submittingQuiz: boolean;
  certificateLoading: boolean;
  onCompleteMaterial: (materialId: string) => Promise<{ courseCompleted?: boolean; error?: string }>;
  onSubmitQuiz: (answers: number[]) => Promise<QuizSubmission | { error: string }>;
  onViewCertificate: () => void;
  onExitPreview?: () => void;
  notice?: ReactNode;
}

export function CoursePlayer(props: CoursePlayerProps) {
  const { course, enrollment, attempts, mode } = props;
  const preview = mode === 'preview';
  const state = learningState(course, enrollment, props.certificate);
  const { isDone, hasQuiz, completed } = state;

  const steps = useMemo<Step[]>(
    () => [
      ...course.materials.map((_, index) => ({ kind: 'material' as const, index })),
      ...(hasQuiz ? [{ kind: 'quiz' as const }] : []),
      { kind: 'finish' as const },
    ],
    [course.materials, hasQuiz],
  );

  const [step, setStep] = useState<Step>(() => {
    if (preview) return steps[0];
    if (state.completed) return { kind: 'finish' };
    const next = course.materials.findIndex((m) => !isDone(m._id));
    if (next >= 0) return { kind: 'material', index: next };
    return hasQuiz ? { kind: 'quiz' } : steps[0];
  });
  const [railOpen, setRailOpen] = useState(false);
  const [materialError, setMaterialError] = useState<string | null>(null);

  const position = Math.max(
    0,
    steps.findIndex((s) => sameStep(s, step)),
  );
  const prevStep = position > 0 ? steps[position - 1] : null;
  const nextStep = position < steps.length - 1 ? steps[position + 1] : null;

  const go = (target: Step) => {
    setStep(target);
    setRailOpen(false);
    setMaterialError(null);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      document.getElementById('player-main')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const goToNextLesson = () => {
    const next = course.materials.findIndex((m) => !isDone(m._id));
    go(next >= 0 ? { kind: 'material', index: next } : steps[0]);
  };

  const markDone = async (materialId: string) => {
    setMaterialError(null);
    const result = await props.onCompleteMaterial(materialId);
    if (result.error) setMaterialError(result.error);
    else if (result.courseCompleted) go({ kind: 'finish' });
  };

  const stepLabel = (s: Step) =>
    s.kind === 'material' ? course.materials[s.index]?.title ?? 'Lesson' : s.kind === 'quiz' ? 'Final quiz' : 'Certificate';

  // Tell the AI tutor which lesson is open so its answers can refer to it.
  const focused = step.kind === 'material' ? course.materials[step.index] : undefined;
  const focusedId = focused?._id ?? null;
  const focusedTitle = focused?.title ?? null;
  useEffect(() => {
    setTutorFocus({ courseId: course._id, materialId: focusedId, materialTitle: focusedTitle });
    return () => setTutorFocus(null);
  }, [course._id, focusedId, focusedTitle]);

  return (
    <main className="pb-28 pt-24 sm:pt-28">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
        <PlayerHeader course={course} state={state} preview={preview} onExitPreview={props.onExitPreview} />

        {props.notice && <div className="mt-6">{props.notice}</div>}

        <div className="mt-6 grid gap-6 lg:mt-8 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-8 xl:grid-cols-[320px_minmax(0,1fr)]">
          {/* Syllabus rail */}
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <Panel padded={false} className="overflow-hidden">
              <div className="border-b border-line px-5 py-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="eyebrow text-muted">Course content</p>
                  <p className="font-mono text-xs tabular-nums text-ink-2">
                    {preview ? plural(state.total, 'lesson', 'lessons') : `${state.done}/${state.total} done`}
                  </p>
                </div>
                {!preview && <ProgressBar value={state.percent} className="mt-3" label="Course progress" />}
                <button
                  type="button"
                  onClick={() => setRailOpen((v) => !v)}
                  aria-expanded={railOpen}
                  aria-controls="syllabus-rail"
                  className="mt-3 flex w-full items-center justify-between gap-3 rounded-xl border border-line bg-paper/60 px-3 py-2.5 text-left text-sm lg:hidden"
                >
                  <span className="min-w-0 truncate">
                    <span className="font-mono text-xs text-muted">Now · </span>
                    <span className="text-ink">{stepLabel(step)}</span>
                  </span>
                  <ChevronDownIcon
                    className={cn('h-4 w-4 shrink-0 transition-transform duration-200', railOpen && 'rotate-180')}
                  />
                </button>
              </div>

              <ol
                id="syllabus-rail"
                className={cn(
                  'scrollbar-thin py-2 lg:block lg:max-h-[calc(100vh-15rem)] lg:overflow-y-auto',
                  railOpen ? 'block' : 'hidden',
                )}
              >
                {course.materials.map((material, index) => {
                  const meta = materialMeta(material.type);
                  const done = !preview && isDone(material._id);
                  return (
                    <RailItem
                      key={material._id}
                      active={step.kind === 'material' && step.index === index}
                      done={done}
                      marker={pad(index + 1)}
                      title={material.title}
                      meta={meta.label}
                      Icon={meta.Icon}
                      onClick={() => go({ kind: 'material', index })}
                    />
                  );
                })}
                {hasQuiz && (
                  <RailItem
                    active={step.kind === 'quiz'}
                    done={!preview && state.quizPassed}
                    locked={!preview && !state.quizUnlocked}
                    marker="Q"
                    title="Final quiz"
                    meta={plural(course.quizzes.length, 'question', 'questions')}
                    Icon={AcademicCapIcon}
                    onClick={() => go({ kind: 'quiz' })}
                  />
                )}
                <RailItem
                  active={step.kind === 'finish'}
                  done={!preview && completed}
                  locked={!preview && !completed}
                  marker={<CheckBadgeIcon className="h-3.5 w-3.5" strokeWidth={1.8} />}
                  title="Certificate"
                  meta={completed ? 'Earned' : 'Unlocks at the end'}
                  Icon={CheckBadgeIcon}
                  onClick={() => go({ kind: 'finish' })}
                />
              </ol>

              <div className="hidden border-t border-line px-5 py-4 lg:block">
                <p className="flex items-start gap-2.5 text-xs leading-relaxed text-muted">
                  <ChatBubbleLeftRightIcon className="mt-0.5 h-4 w-4 shrink-0 text-ink-2" strokeWidth={1.6} />
                  Stuck on something? The AI tutor knows which lesson you’re on.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() =>
                    openTutor(focusedTitle ? { prompt: `Can you explain the key ideas in "${focusedTitle}"?` } : {})
                  }
                >
                  Ask the tutor
                </Button>
              </div>
            </Panel>
          </aside>

          {/* Main viewer */}
          <section id="player-main" className="min-w-0 scroll-mt-24" aria-live="polite">
            {step.kind === 'material' && course.materials[step.index] && (
              <MaterialStep
                key={course.materials[step.index]._id}
                course={course}
                index={step.index}
                done={!preview && isDone(course.materials[step.index]._id)}
                preview={preview}
                completing={props.completingId === course.materials[step.index]._id}
                busy={Boolean(props.completingId)}
                error={materialError}
                onDismissError={() => setMaterialError(null)}
                onMarkDone={() => markDone(course.materials[step.index]._id)}
                prevLabel={prevStep ? stepLabel(prevStep) : null}
                nextLabel={nextStep ? (nextStep.kind === 'material' ? 'Next lesson' : nextStep.kind === 'quiz' ? 'Go to quiz' : 'Finish') : null}
                onPrev={prevStep ? () => go(prevStep) : undefined}
                onNext={nextStep ? () => go(nextStep) : undefined}
              />
            )}

            {step.kind === 'quiz' && (
              <QuizPanel
                questions={course.quizzes}
                attempts={attempts}
                unlocked={state.quizUnlocked}
                remainingLessons={state.total - state.done}
                passed={state.quizPassed}
                preview={preview}
                submitting={props.submittingQuiz}
                certificateLoading={props.certificateLoading}
                onSubmit={props.onSubmitQuiz}
                onGoToLessons={goToNextLesson}
                onViewCertificate={props.onViewCertificate}
              />
            )}

            {step.kind === 'finish' && (
              <FinishStep
                course={course}
                enrollment={enrollment}
                state={state}
                preview={preview}
                certificateLoading={props.certificateLoading}
                onViewCertificate={props.onViewCertificate}
                onContinue={() => (state.quizUnlocked && hasQuiz ? go({ kind: 'quiz' }) : goToNextLesson())}
              />
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

type LearningState = ReturnType<typeof learningState>;

function PlayerHeader({
  course,
  state,
  preview,
  onExitPreview,
}: {
  course: CourseDetail;
  state: LearningState;
  preview: boolean;
  onExitPreview?: () => void;
}) {
  return (
    <header>
      <nav aria-label="Breadcrumb" className="eyebrow flex flex-wrap items-center gap-2 text-muted">
        <Link href="/courses" className="link-underline hover:text-ink">
          Catalogue
        </Link>
        <span aria-hidden>/</span>
        <span>{course.category}</span>
        {!preview && (
          <>
            <span aria-hidden className="hidden sm:inline">
              ·
            </span>
            <Link href="/dashboard/student" className="link-underline hidden hover:text-ink sm:inline">
              My learning
            </Link>
          </>
        )}
      </nav>

      <div className="mt-4 flex flex-col gap-6 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-4xl leading-[0.95] text-ink sm:text-5xl">{course.title}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
            <LevelBadge level={course.level} />
            <span>{plural(course.materials.length, 'lesson', 'lessons')}</span>
            {state.hasQuiz && <span>{course.quizzes.length}-question quiz</span>}
            <span className="flex items-center gap-2">
              <Avatar name={course.instructor?.name ?? 'Instructor'} size="xs" tone="paper" />
              {course.instructor?.name ?? 'LearnAI instructor'}
            </span>
          </div>
        </div>

        {preview ? (
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone="info" dot>
              Preview — progress isn’t tracked
            </Badge>
            {onExitPreview && (
              <Button variant="outline" size="sm" onClick={onExitPreview}>
                Exit preview
              </Button>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-4">
            <ProgressRing value={state.percent} size={58} stroke={4} />
            <div>
              <p className="text-sm font-medium text-ink">
                {state.completed ? 'Course complete' : `${state.percent}% complete`}
              </p>
              <p className="eyebrow mt-1 text-muted">
                {state.done}/{state.total} lessons
                {state.hasQuiz ? ` · quiz ${state.quizPassed ? 'passed' : 'to go'}` : ''}
              </p>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

function RailItem({
  active,
  done,
  locked,
  marker,
  title,
  meta,
  Icon,
  onClick,
}: {
  active: boolean;
  done: boolean;
  locked?: boolean;
  marker: ReactNode;
  title: string;
  meta: string;
  Icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-current={active ? 'step' : undefined}
        className={cn(
          'relative flex w-full items-start gap-3 px-5 py-3 text-left transition-colors duration-200',
          active ? 'bg-paper-2' : 'hover:bg-paper-2/60',
        )}
      >
        {active && <span aria-hidden className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-ink" />}
        <span
          className={cn(
            'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[10px] tabular-nums',
            done
              ? 'bg-brand text-brand-fg'
              : active
                ? 'border border-ink bg-card text-ink'
                : 'border border-line bg-card text-muted',
          )}
        >
          {done ? (
            <CheckIcon className="h-3.5 w-3.5" strokeWidth={2.4} />
          ) : locked ? (
            <LockClosedIcon className="h-3 w-3" strokeWidth={2} />
          ) : (
            marker
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn('line-clamp-2 text-sm leading-snug', active ? 'font-medium text-ink' : 'text-ink-2')}>
            {title}
          </span>
          <span className="eyebrow mt-1 flex items-center gap-1.5 text-[10px] text-faint">
            <Icon className="h-3 w-3" strokeWidth={1.8} />
            {meta}
          </span>
        </span>
      </button>
    </li>
  );
}

function MaterialStep({
  course,
  index,
  done,
  preview,
  completing,
  busy,
  error,
  onDismissError,
  onMarkDone,
  prevLabel,
  nextLabel,
  onPrev,
  onNext,
}: {
  course: CourseDetail;
  index: number;
  done: boolean;
  preview: boolean;
  completing: boolean;
  busy: boolean;
  error: string | null;
  onDismissError: () => void;
  onMarkDone: () => void;
  prevLabel: string | null;
  nextLabel: string | null;
  onPrev?: () => void;
  onNext?: () => void;
}) {
  const material = course.materials[index];
  const meta = materialMeta(material.type);
  const href = safeUrl(material.url);

  return (
    <Panel padded={false} className="overflow-hidden">
      <header className="flex flex-col gap-4 px-5 pt-5 sm:flex-row sm:items-start sm:justify-between sm:px-7 sm:pt-7">
        <div className="min-w-0">
          <p className="eyebrow flex items-center gap-2 text-muted">
            <meta.Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
            Lesson {pad(index + 1)} of {pad(course.materials.length)} · {meta.label}
          </p>
          <h2 className="mt-3 font-display text-[32px] leading-[1.02] text-ink sm:text-[40px]">{material.title}</h2>
          {material.description && (
            <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted">{material.description}</p>
          )}
        </div>
        {href && (
          <OpenInNewTab
            href={href}
            label={material.type === 'youtube' ? 'Watch on YouTube' : 'Open in new tab'}
            className="self-start"
          />
        )}
      </header>

      <div className="mt-5 px-2 sm:px-3">
        <MaterialViewer material={material} />
      </div>

      {error && (
        <div className="px-4 pt-4 sm:px-6">
          <Notice tone="danger" onDismiss={onDismissError}>
            {error}
          </Notice>
        </div>
      )}

      <div className="mt-3 grid grid-cols-[auto_1fr_auto] items-center gap-2 border-t border-line px-3 py-3 sm:px-5">
        <Button
          variant="ghost"
          onClick={onPrev}
          disabled={!onPrev}
          leading={<ArrowLeftIcon className="h-4 w-4" />}
          aria-label={prevLabel ? `Previous: ${prevLabel}` : 'Previous'}
        >
          <span className="hidden sm:inline">Previous</span>
        </Button>

        <div className="flex justify-center">
          {preview ? (
            <span className="eyebrow text-faint">Preview</span>
          ) : done ? (
            <span className="inline-flex items-center gap-2 text-sm text-ink-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand text-brand-fg">
                <CheckIcon className="h-3 w-3" strokeWidth={2.6} />
              </span>
              Completed
            </span>
          ) : (
            <Button
              variant="accent"
              onClick={onMarkDone}
              loading={completing}
              disabled={busy && !completing}
              leading={<CheckIcon className="h-4 w-4" strokeWidth={2} />}
            >
              {completing ? 'Saving…' : 'Mark as done'}
            </Button>
          )}
        </div>

        <Button
          variant={done || preview ? 'primary' : 'outline'}
          onClick={onNext}
          disabled={!onNext}
          trailing={<ArrowRightIcon className="h-4 w-4" />}
          aria-label={nextLabel ?? 'Next'}
        >
          <span className="hidden sm:inline">{nextLabel ?? 'Next'}</span>
        </Button>
      </div>
    </Panel>
  );
}

function FinishStep({
  course,
  enrollment,
  state,
  preview,
  certificateLoading,
  onViewCertificate,
  onContinue,
}: {
  course: CourseDetail;
  enrollment: Enrollment | null;
  state: LearningState;
  preview: boolean;
  certificateLoading: boolean;
  onViewCertificate: () => void;
  onContinue: () => void;
}) {
  if (preview) {
    return (
      <Panel className="p-6 sm:p-8">
        <Eyebrow>Certificate · preview</Eyebrow>
        <h2 className="mt-4 font-display text-4xl leading-[0.95] text-ink">
          Students earn a <em className="italic">certificate</em> here
        </h2>
        <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted">
          It’s issued automatically once a student finishes every lesson
          {state.hasQuiz ? ' and passes the final quiz' : ''}, with their name and completion date.
        </p>
      </Panel>
    );
  }

  if (state.completed) {
    const completedOn = formatDate(enrollment?.completedAt);
    return (
      <Panel tone="night" padded={false} className="relative overflow-hidden">
        <div aria-hidden className="dot-grid-night pointer-events-none absolute inset-0 opacity-60" />
        <p
          aria-hidden
          className="pointer-events-none absolute -bottom-10 -right-4 hidden select-none font-display text-[260px] italic leading-none text-bone/[0.05] sm:block"
        >
          fin.
        </p>
        <div className="relative p-7 sm:p-12">
          <p className="eyebrow flex items-center gap-2 text-brand-on-night">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-brand-on-night" />
            Course complete
          </p>
          <h2 className="mt-5 max-w-2xl font-display text-5xl leading-[0.92] text-bone sm:text-6xl">
            You finished <em className="italic">{course.title}</em>.
          </h2>
          <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-bone-muted">
            {completedOn ? `Completed on ${completedOn}` : 'Completed'}
            {state.hasQuiz && enrollment?.quizScore
              ? ` with ${enrollment.quizScore}/${course.quizzes.length} on the final quiz`
              : ''}
            . Your certificate is ready to view, download or print.
          </p>
          <div className="mt-9 flex flex-wrap gap-2">
            <Button
              variant="accent"
              size="lg"
              onClick={onViewCertificate}
              loading={certificateLoading}
              leading={<CheckBadgeIcon className="h-5 w-5" strokeWidth={1.7} />}
            >
              View certificate
            </Button>
            <ButtonLink href="/dashboard/student" variant="night-outline" size="lg">
              Back to my learning
            </ButtonLink>
          </div>
        </div>
      </Panel>
    );
  }

  if (state.total === 0 && !state.hasQuiz) {
    return (
      <Panel className="p-6 sm:p-8">
        <Eyebrow>Nothing here yet</Eyebrow>
        <h2 className="mt-4 font-display text-4xl leading-[0.95] text-ink sm:text-5xl">
          Lessons are <em className="italic">on the way</em>
        </h2>
        <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-muted">
          The instructor hasn’t added any lessons to this course yet. You’re enrolled, so it will be here in My learning
          when they do.
        </p>
        <ButtonLink href="/dashboard/student" variant="outline" className="mt-8">
          Back to my learning
        </ButtonLink>
      </Panel>
    );
  }

  const checklist = [
    {
      label: `Finish every lesson`,
      detail: `${state.done} of ${state.total} done`,
      done: state.allDone,
    },
    ...(state.hasQuiz
      ? [{ label: 'Pass the final quiz', detail: `${passMark(course.quizzes.length)}/${course.quizzes.length} to pass`, done: state.quizPassed }]
      : []),
  ];

  return (
    <Panel className="p-6 sm:p-8">
      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-paper text-ink-2">
        <LockClosedIcon className="h-5 w-5" strokeWidth={1.6} />
      </span>
      <h2 className="mt-6 font-display text-4xl leading-[0.95] text-ink sm:text-5xl">
        Your certificate is <em className="italic">waiting</em>
      </h2>
      <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-muted">
        It’s issued the moment you finish — with your name and the date you completed the course.
      </p>
      <ul className="mt-8 divide-y divide-line border-y border-line">
        {checklist.map((item) => (
          <li key={item.label} className="flex items-center gap-4 py-4">
            <span
              className={cn(
                'flex h-6 w-6 shrink-0 items-center justify-center rounded-full',
                item.done ? 'bg-brand text-brand-fg' : 'border border-line-strong',
              )}
            >
              {item.done && <CheckIcon className="h-3.5 w-3.5" strokeWidth={2.4} />}
            </span>
            <span className={cn('flex-1 text-[15px]', item.done ? 'text-muted line-through decoration-line-strong' : 'text-ink')}>
              {item.label}
            </span>
            <span className="font-mono text-xs tabular-nums text-muted">{item.detail}</span>
          </li>
        ))}
      </ul>
      <Button className="mt-8" onClick={onContinue} trailing={<ArrowRightIcon className="h-4 w-4" />}>
        {state.quizUnlocked && state.hasQuiz ? 'Take the quiz' : 'Continue learning'}
      </Button>
    </Panel>
  );
}
