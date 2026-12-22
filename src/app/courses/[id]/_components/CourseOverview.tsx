'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  AcademicCapIcon,
  ArrowRightIcon,
  ChatBubbleLeftRightIcon,
  CheckBadgeIcon,
  EyeIcon,
  LockClosedIcon,
} from '@heroicons/react/24/outline';
import { logout, type SessionUser } from '@/app/lib/session';
import { cn } from '@/app/lib/cn';
import { CourseThumb } from '@/app/components/CourseThumb';
import {
  Avatar,
  Badge,
  Button,
  ButtonLink,
  Eyebrow,
  LevelBadge,
  Notice,
  Panel,
  Reveal,
  Skeleton,
  statusTone,
} from '@/app/components/ui';
import { materialMeta, materialSummary, pad, passMark, plural } from './materials';
import type { EnrollStatus } from './use-course-learning';
import type { CourseAccess, CourseDetail } from './types';

export interface CourseOverviewProps {
  course: CourseDetail;
  access: CourseAccess;
  sessionReady: boolean;
  user: SessionUser | null;
  enrollStatus: EnrollStatus;
  checkError?: 'session' | 'network' | null;
  enrolling: boolean;
  enrollError: string | null;
  onEnroll: () => void;
  onRetry: () => void;
  onPreview?: () => void;
  notice?: React.ReactNode;
}

/** Splits the description into a short lede sentence and the rest. */
function splitDescription(text: string) {
  const clean = text.trim();
  const match = clean.match(/^([\s\S]{40,220}?[.!?])\s+([\s\S]+)$/);
  return match ? { lede: match[1], rest: match[2] } : { lede: clean, rest: '' };
}

export function CourseOverview(props: CourseOverviewProps) {
  const { course, access } = props;
  const { lede, rest } = splitDescription(course.description || '');
  const [expanded, setExpanded] = useState(false);
  const longRest = rest.length > 180;
  const hasQuiz = course.quizCount > 0;
  const canOpen = access.owner || access.admin;
  const instructorName = course.instructor?.name ?? 'LearnAI instructor';
  const updatedAt = course.updatedAt ? new Date(course.updatedAt) : null;
  const updated =
    updatedAt && !Number.isNaN(updatedAt.getTime())
      ? updatedAt.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
      : null;

  const ledger = [
    { term: 'Level', value: <LevelBadge level={course.level} /> },
    { term: 'Lessons', value: <span className="font-display text-[28px] leading-none tabular-nums">{course.materials.length}</span> },
    {
      term: 'Final quiz',
      value: hasQuiz ? (
        <span className="font-display text-[28px] leading-none tabular-nums">
          {course.quizCount}
          <span className="ml-1.5 font-sans text-sm text-muted">questions</span>
        </span>
      ) : (
        <span className="text-[15px] text-ink-2">None</span>
      ),
    },
    {
      term: 'Instructor',
      value: (
        <span className="flex min-w-0 items-center gap-2 text-[15px] leading-tight text-ink">
          <Avatar name={instructorName} size="xs" tone="brand" />
          <span className="line-clamp-2 break-words">{instructorName}</span>
        </span>
      ),
    },
  ];

  return (
    <main className="pb-28 pt-28 sm:pt-32">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        {props.notice && <div className="mb-8">{props.notice}</div>}

        <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_360px]">
          {/* Hero */}
          <Reveal immediate as="section" className="lg:col-start-1 lg:row-start-1">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <nav aria-label="Breadcrumb" className="eyebrow flex flex-wrap items-center gap-2 text-muted">
                <Link href="/courses" className="link-underline hover:text-ink">
                  Catalogue
                </Link>
                <span aria-hidden>/</span>
                <span className="text-ink-2">{course.category}</span>
              </nav>
              {updated && <p className="eyebrow hidden text-faint sm:block">Updated {updated}</p>}
            </div>

            {course.status && course.status !== 'approved' && (
              <Badge tone={statusTone(course.status)} dot className="mt-6">
                {course.status === 'pending' ? 'Pending review' : course.status.charAt(0).toUpperCase() + course.status.slice(1)}
                {' — not visible to students'}
              </Badge>
            )}

            <h1 className="mt-6 break-words font-display text-[52px] leading-[0.92] tracking-[-0.02em] text-ink sm:text-7xl lg:text-[88px]">
              {course.title}
            </h1>

            {lede && <p className="mt-8 max-w-2xl text-[19px] leading-[1.5] text-ink-2">{lede}</p>}
            {rest && (
              <p
                id="course-description-rest"
                className={cn(
                  'mt-4 max-w-2xl text-[15px] leading-relaxed text-muted',
                  longRest && !expanded && 'line-clamp-3 sm:line-clamp-none',
                )}
              >
                {rest}
              </p>
            )}
            {longRest && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-expanded={expanded}
                aria-controls="course-description-rest"
                className="mt-2 text-sm text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink sm:hidden"
              >
                {expanded ? 'Show less' : 'Read more'}
              </button>
            )}

            <dl className="mt-10 grid grid-cols-2 border-y border-line sm:grid-cols-4">
              {ledger.map((item, i) => (
                <div
                  key={item.term}
                  className={cn(
                    'min-w-0 py-5',
                    i % 2 === 1 && 'border-l border-line pl-5',
                    i >= 2 && 'border-t border-line sm:border-t-0',
                    i > 0 && 'sm:border-l sm:pl-5',
                  )}
                >
                  <dt className="eyebrow text-muted">{item.term}</dt>
                  <dd className="mt-3 flex min-h-7 items-center">{item.value}</dd>
                </div>
              ))}
            </dl>
          </Reveal>

          {/* Enrol card */}
          <aside className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <Reveal immediate delay={0.08} className="lg:sticky lg:top-28">
              <EnrolCard {...props} />
            </Reveal>
          </aside>

          {/* Syllabus + how it works */}
          <div className="space-y-16 lg:col-start-1 lg:row-start-2">
            <Reveal as="section" aria-labelledby="syllabus-title">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink pb-5">
                <div>
                  <Eyebrow index={1}>Syllabus</Eyebrow>
                  <h2 id="syllabus-title" className="mt-4 font-display text-4xl leading-[0.95] text-ink sm:text-5xl">
                    What you’ll <em className="italic">work through</em>
                  </h2>
                </div>
                <p className="font-mono text-xs text-muted">
                  {plural(course.materials.length, 'lesson', 'lessons')}
                  {hasQuiz ? ' · 1 quiz' : ''}
                </p>
              </div>

              {course.materials.length === 0 ? (
                <p className="py-8 text-[15px] text-muted">The instructor hasn’t added lessons yet.</p>
              ) : (
                <ol>
                  {course.materials.map((material, i) => {
                    const meta = materialMeta(material.type);
                    return (
                      <SyllabusRow
                        key={material._id}
                        index={pad(i + 1)}
                        title={material.title}
                        description={material.description}
                        label={meta.label}
                        Icon={meta.Icon}
                        locked={!canOpen}
                      />
                    );
                  })}
                  {hasQuiz && (
                    <SyllabusRow
                      index="Q"
                      title="Final quiz"
                      description={`${plural(course.quizCount, 'multiple-choice question', 'multiple-choice questions')} · pass with ${passMark(course.quizCount)} correct`}
                      label="Quiz"
                      Icon={AcademicCapIcon}
                      locked={!canOpen}
                      tinted
                    />
                  )}
                  <SyllabusRow
                    index="—"
                    title="Certificate of completion"
                    description="Issued with your name as soon as you finish."
                    label="Certificate"
                    Icon={CheckBadgeIcon}
                    locked={!canOpen}
                    tinted
                  />
                </ol>
              )}
            </Reveal>

            <Reveal as="section">
              <Panel tone="night" padded={false} className="relative overflow-hidden">
                <div aria-hidden className="dot-grid-night pointer-events-none absolute inset-0 opacity-60" />
                <div className="relative p-7 sm:p-10">
                  <Eyebrow index={2} tone="bone">
                    How it works
                  </Eyebrow>
                  <h2 className="mt-4 max-w-lg font-display text-4xl leading-[0.95] text-bone sm:text-5xl">
                    From first lesson to <em className="italic text-brand-on-night">certificate</em>
                  </h2>
                  <ol className="mt-10 grid gap-8 border-t border-night-line pt-8 sm:grid-cols-3 sm:gap-6">
                    {[
                      {
                        title: 'Work through the lessons',
                        text: 'Watch, read and mark each lesson done at your own pace.',
                      },
                      hasQuiz
                        ? {
                            title: 'Pass the final quiz',
                            text: `Get ${passMark(course.quizCount)} of ${course.quizCount} right. Retake it as often as you need.`,
                          }
                        : { title: 'Finish every lesson', text: 'This course has no quiz — completing the lessons is enough.' },
                      { title: 'Download your certificate', text: 'A PDF with your name and completion date, ready to share.' },
                    ].map((stepItem, i) => (
                      <li key={stepItem.title}>
                        <p className="font-mono text-xs text-brand-on-night">{pad(i + 1)}</p>
                        <p className="mt-3 text-[17px] font-medium tracking-tight text-bone">{stepItem.title}</p>
                        <p className="mt-2 text-sm leading-relaxed text-bone-muted">{stepItem.text}</p>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-10 flex items-start gap-3 border-t border-night-line pt-6 text-sm text-bone-muted">
                    <ChatBubbleLeftRightIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-on-night" strokeWidth={1.7} />
                    Stuck on a concept? The AI tutor knows which course you’re in — ask it from any lesson.
                  </p>
                </div>
              </Panel>
            </Reveal>
          </div>
        </div>
      </div>
    </main>
  );
}

function SyllabusRow({
  index,
  title,
  description,
  label,
  Icon,
  locked,
  tinted,
}: {
  index: string;
  title: string;
  description?: string;
  label: string;
  Icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  locked?: boolean;
  tinted?: boolean;
}) {
  return (
    <li className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-start gap-x-3 border-b border-line py-5 sm:grid-cols-[3rem_minmax(0,1fr)_auto] sm:gap-x-4">
      <span className={cn('pt-1 font-mono text-xs tabular-nums', tinted ? 'text-faint' : 'text-muted')}>{index}</span>
      <div className="min-w-0">
        <p className={cn('text-[16px] font-medium leading-snug', tinted ? 'text-ink-2' : 'text-ink')}>{title}</p>
        {description && <p className="mt-1 line-clamp-2 text-sm text-muted">{description}</p>}
      </div>
      <span className="flex items-center gap-2.5 pt-0.5 text-muted">
        <span className="eyebrow hidden text-[10px] sm:inline">{label}</span>
        <span className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-card text-ink-2">
          <Icon className="h-4 w-4" strokeWidth={1.6} />
        </span>
        {locked && (
          <>
            <LockClosedIcon className="h-3.5 w-3.5 text-faint" strokeWidth={1.8} />
            <span className="sr-only">Locked</span>
          </>
        )}
      </span>
    </li>
  );
}

function EnrolCard(props: CourseOverviewProps) {
  const { course, access, user, sessionReady, enrollStatus } = props;
  const summary = materialSummary(course);
  const signInHref = `/auth/signin?next=/courses/${course._id}`;
  const signUpHref = `/auth/signup?next=/courses/${course._id}`;
  const role = user?.needsRoleSelection ? '' : user?.role ?? '';

  // logout() drops the rejected token before navigating; with it still stored,
  // RouteGuard would send /auth/signin straight back to this page.
  const sessionExpired = (
    <div className="space-y-3">
      <Notice tone="warning" title="Your session has expired">
        Sign in again to pick up where you left off.
      </Notice>
      <Button
        variant="accent"
        size="lg"
        className="w-full"
        onClick={() => logout(`${signInHref}&error=session_expired`)}
      >
        Sign in again
      </Button>
    </div>
  );

  let action: React.ReactNode;
  if (!sessionReady || (role === 'student' && enrollStatus === 'checking')) {
    action = <Skeleton className="h-12 rounded-full" />;
  } else if (!user && props.checkError === 'session') {
    action = sessionExpired;
  } else if (!user) {
    action = (
      <>
        <ButtonLink href={signInHref} variant="accent" size="lg" className="w-full" trailing={<ArrowRightIcon className="h-4 w-4" />}>
          Sign in to enrol
        </ButtonLink>
        <p className="mt-3 text-center text-sm text-muted">
          New here?{' '}
          <Link href={signUpHref} className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
            Create a free account
          </Link>
        </p>
      </>
    );
  } else if (!role) {
    action = (
      <>
        <ButtonLink href="/auth/select-role" variant="accent" size="lg" className="w-full">
          Choose your role to enrol
        </ButtonLink>
        <p className="mt-3 text-center text-sm text-muted">Pick “Student” to start learning.</p>
      </>
    );
  } else if (role === 'student') {
    action =
      enrollStatus === 'error' ? (
        props.checkError === 'session' ? (
          sessionExpired
        ) : (
          <div className="space-y-3">
            <Notice tone="danger" title="We couldn’t check your enrolment">
              Your progress is safe — this was a connection problem.
            </Notice>
            <Button variant="outline" size="lg" className="w-full" onClick={props.onRetry}>
              Try again
            </Button>
          </div>
        )
      ) : (
        <>
          <Button variant="accent" size="lg" className="w-full" loading={props.enrolling} onClick={props.onEnroll}>
            {props.enrolling ? 'Enrolling…' : 'Enrol — it’s free'}
          </Button>
          {props.enrollError && (
            <Notice tone="danger" className="mt-3">
              {props.enrollError}
            </Notice>
          )}
        </>
      );
  } else {
    action = (
      <div className="space-y-3">
        <Notice tone="info" title={access.owner ? 'This is your course' : 'Student accounts only'}>
          You’re signed in as {role === 'admin' ? 'an admin' : 'an instructor'}. Only student accounts can enrol.
        </Notice>
        {(access.owner || access.admin) && props.onPreview && (
          <Button
            variant="outline"
            size="lg"
            className="w-full"
            onClick={props.onPreview}
            leading={<EyeIcon className="h-4 w-4" strokeWidth={1.8} />}
          >
            Preview lessons
          </Button>
        )}
      </div>
    );
  }

  return (
    <Panel padded={false} className="overflow-hidden">
      <div className="p-2">
        <CourseThumb
          src={course.thumbnail}
          title={course.title}
          category={course.category}
          priority
          sizes="(min-width: 1024px) 360px, 100vw"
          className="aspect-[16/10] w-full rounded-xl"
        />
      </div>
      <div className="px-5 pb-6 pt-4 sm:px-6">
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-display text-[44px] leading-none text-ink">Free</p>
          <p className="eyebrow text-muted">Self-paced</p>
        </div>
        <div className="mt-6">{action}</div>

        <ul className="mt-7 space-y-3 border-t border-line pt-6 text-sm text-ink-2">
          {summary.map((item) => (
            <IncludedItem key={item.type} Icon={item.Icon}>
              {item.text}
            </IncludedItem>
          ))}
          {course.quizCount > 0 && (
            <IncludedItem Icon={AcademicCapIcon}>
              {course.quizCount}-question final quiz
            </IncludedItem>
          )}
          <IncludedItem Icon={CheckBadgeIcon}>Certificate of completion</IncludedItem>
          <IncludedItem Icon={ChatBubbleLeftRightIcon}>AI tutor that knows this course</IncludedItem>
        </ul>
      </div>
    </Panel>
  );
}

function IncludedItem({
  Icon,
  children,
}: {
  Icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  children: React.ReactNode;
}) {
  return (
    <li className="flex items-center gap-3">
      <Icon className="h-[18px] w-[18px] shrink-0 text-muted" strokeWidth={1.6} />
      <span>{children}</span>
    </li>
  );
}
