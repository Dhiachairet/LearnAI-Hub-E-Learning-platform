'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type ComponentType, type SVGProps } from 'react';
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BookOpenIcon,
  CheckBadgeIcon,
  ClockIcon,
  GlobeAltIcon,
  PencilSquareIcon,
  PlusIcon,
  UsersIcon,
} from '@heroicons/react/24/outline';
import DashboardShell from '../../components/DashboardShell';
import { instructorNav } from '../../components/dashboard-nav';
import { CourseThumb } from '../../components/CourseThumb';
import {
  Badge,
  Button,
  ButtonLink,
  Eyebrow,
  Notice,
  PageHeader,
  PageLoader,
  Panel,
  PanelHeader,
  Skeleton,
  StatStrip,
  statusTone,
  type StatItem,
} from '../../components/ui';
import { cn } from '../../lib/cn';
import { authFetch, dashboardPathFor, logout, useSession } from '../../lib/session';

type CourseStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'reported';

interface InstructorCourse {
  _id: string;
  title: string;
  category?: string;
  level?: string;
  status: CourseStatus | string;
  thumbnail?: string;
  studentsEnrolled?: number;
  createdAt?: string;
  updatedAt?: string;
}

interface InstructorStats {
  totalCourses: number;
  publishedCourses: number;
  draftCourses: number;
  pendingCourses: number;
  rejectedCourses?: number;
  reportedCourses?: number;
  totalStudents: number;
  uniqueStudents?: number;
}

const COURSES_HREF = '/dashboard/instructor/courses';
const NEW_COURSE_HREF = '/dashboard/instructor/courses?new=1';
const SIGN_IN_HREF = '/auth/signin?next=%2Fdashboard%2Finstructor';

const STATUS_META: Record<CourseStatus, { label: string; bar: string }> = {
  approved: { label: 'Published', bar: 'bg-success' },
  pending: { label: 'In review', bar: 'bg-warning' },
  draft: { label: 'Draft', bar: 'bg-line-strong' },
  rejected: { label: 'Rejected', bar: 'bg-danger' },
  reported: { label: 'Reported', bar: 'bg-ember' },
};
const STATUS_ORDER: CourseStatus[] = ['approved', 'pending', 'draft', 'rejected', 'reported'];

const statusLabel = (status: string) =>
  STATUS_META[status as CourseStatus]?.label ?? status.charAt(0).toUpperCase() + status.slice(1);

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/** Why rejected / reported courses need work. Neither status is shown in the public catalog. */
function attentionText(rejected: number, reported: number) {
  if (rejected && reported) {
    return `${rejected} rejected and ${reported} reported, so they're out of the catalog for now.`;
  }
  if (rejected) {
    return rejected === 1
      ? "An admin didn't approve it, so it isn't in the catalog."
      : "An admin didn't approve them, so they aren't in the catalog.";
  }
  return reported === 1
    ? 'It was reported and is hidden from the catalog while an admin looks into it.'
    : 'They were reported and are hidden from the catalog while an admin looks into them.';
}

function formatDate(value?: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
}

export default function InstructorOverviewPage() {
  const router = useRouter();
  const { user, ready } = useSession();
  // Same rule as RouteGuard and the courses page: the studio is for instructors.
  const allowed = user?.role === 'instructor';

  const [courses, setCourses] = useState<InstructorCourse[] | null>(null);
  const [stats, setStats] = useState<InstructorStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string; signIn?: boolean } | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace(SIGN_IN_HREF);
    else if (!allowed) router.replace(dashboardPathFor(user.role));
  }, [ready, user, allowed, router]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/dashboard/instructor/api/courses', { cache: 'no-store' });
      if (res.status === 401) {
        logout(SIGN_IN_HREF);
        return;
      }
      const data = await res.json().catch(() => null);
      if (res.status === 403) {
        // The token still says instructor but the account no longer is one.
        setError({ message: data?.error || 'Your account no longer has instructor access.', signIn: true });
        return;
      }
      if (!res.ok || !Array.isArray(data?.courses)) {
        setError({ message: data?.error || data?.message || 'We could not load your courses. Please try again.' });
        return;
      }
      setCourses(data.courses);
      setStats(data.stats ?? null);
    } catch {
      setError({ message: 'Network error. Check your connection and try again.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (allowed) void load();
  }, [allowed, load]);

  if (!ready || !user || !allowed) {
    return (
      <div className="min-h-screen bg-paper">
        <PageLoader label="Opening your studio" />
      </div>
    );
  }

  const firstName = user.name?.trim().split(/\s+/)[0] || 'there';

  return (
    <DashboardShell role="instructor" nav={instructorNav} userName={user.name} onLogout={() => logout()}>
      <PageHeader
        eyebrow="Studio"
        title={
          <>
            {greeting()}, <em>{firstName}</em>
          </>
        }
        description="Here is where your courses stand today."
        actions={
          // The first-course panel carries its own call to action.
          courses?.length === 0 ? undefined : (
            <ButtonLink href={NEW_COURSE_HREF} variant="accent" leading={<PlusIcon className="h-4 w-4" strokeWidth={2} />}>
              New course
            </ButtonLink>
          )
        }
      />

      {error && (
        <Notice tone="danger" title={error.signIn ? 'Please sign in again' : 'Something went wrong'} className="mt-8">
          <p>{error.message}</p>
          {error.signIn ? (
            <Button variant="outline" size="sm" className="mt-3" onClick={() => logout(SIGN_IN_HREF)}>
              Sign in again
            </Button>
          ) : (
            <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>
              Try again
            </Button>
          )}
        </Notice>
      )}

      {loading && !courses ? (
        <OverviewSkeleton />
      ) : courses && courses.length === 0 ? (
        <FirstCourse />
      ) : courses ? (
        <Overview courses={courses} stats={stats} />
      ) : null}
    </DashboardShell>
  );
}

function Overview({ courses, stats }: { courses: InstructorCourse[]; stats: InstructorStats | null }) {
  const counts = useMemo(() => {
    const byStatus = Object.fromEntries(STATUS_ORDER.map((s) => [s, 0])) as Record<CourseStatus, number>;
    for (const course of courses) {
      if (course.status in byStatus) byStatus[course.status as CourseStatus] += 1;
    }
    return byStatus;
  }, [courses]);

  const recent = useMemo(
    () =>
      [...courses]
        .sort((a, b) => new Date(b.updatedAt ?? 0).getTime() - new Date(a.updatedAt ?? 0).getTime())
        .slice(0, 5),
    [courses],
  );

  const enrolments = stats?.totalStudents ?? courses.reduce((n, c) => n + (c.studentsEnrolled ?? 0), 0);
  const learners = stats?.uniqueStudents ?? enrolments;
  const drafts = stats?.draftCourses ?? counts.draft;
  const needsAttention = counts.rejected + counts.reported;

  const statItems: StatItem[] = [
    {
      label: 'Courses',
      value: stats?.totalCourses ?? courses.length,
      hint: drafts > 0 ? `${plural(drafts, 'draft')} in progress` : 'No drafts in progress',
      icon: BookOpenIcon,
    },
    {
      label: 'Published',
      value: stats?.publishedCourses ?? counts.approved,
      hint: 'Live in the public catalog',
      icon: CheckBadgeIcon,
    },
    {
      label: 'In review',
      value: stats?.pendingCourses ?? counts.pending,
      hint: 'Waiting for an admin',
      icon: ClockIcon,
    },
    {
      label: 'Learners',
      value: learners,
      hint: learners === enrolments ? 'Enrolled across your courses' : `${plural(enrolments, 'enrolment')} in total`,
      icon: UsersIcon,
    },
  ];

  return (
    <div className="mt-10 space-y-6">
      <StatStrip items={statItems} />

      {needsAttention > 0 && (
        <Notice tone="warning" title={`${plural(needsAttention, 'course')} ${needsAttention === 1 ? 'needs' : 'need'} your attention`}>
          {attentionText(counts.rejected, counts.reported)} Update {needsAttention === 1 ? 'it' : 'them'} in{' '}
          <Link href={COURSES_HREF} className="font-medium underline underline-offset-2">
            My courses
          </Link>
          , then submit for review again.
        </Notice>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Panel padded={false} className="min-w-0 overflow-hidden">
          <PanelHeader
            eyebrow="01 — Recent"
            title="Recently updated"
            className="mb-0 border-b border-line px-5 py-4 sm:px-6"
            actions={
              <ButtonLink
                href={COURSES_HREF}
                variant="ghost"
                size="sm"
                trailing={<ArrowRightIcon className="h-3.5 w-3.5" strokeWidth={1.8} />}
              >
                All courses
              </ButtonLink>
            }
          />
          <ul className="divide-y divide-line">
            {recent.map((course, i) => (
              <RecentCourseRow key={course._id} course={course} index={i} />
            ))}
          </ul>
          {courses.length > recent.length && (
            <p className="border-t border-line px-5 py-3 text-xs text-muted sm:px-6">
              Showing {recent.length} of {courses.length} courses.
            </p>
          )}
        </Panel>

        <div className="flex min-w-0 flex-col gap-6">
          <Pipeline counts={counts} total={courses.length} />
          <QuickActions />
        </div>
      </div>
    </div>
  );
}

function RecentCourseRow({ course, index }: { course: InstructorCourse; index: number }) {
  const students = course.studentsEnrolled ?? 0;
  const updated = formatDate(course.updatedAt ?? course.createdAt);

  return (
    <li>
      <Link
        href={COURSES_HREF}
        className="group flex items-center gap-3 px-5 py-4 transition-colors hover:bg-paper-2/60 sm:gap-4 sm:px-6"
      >
        <span className="hidden w-6 shrink-0 font-mono text-xs tabular-nums text-faint sm:block">
          {String(index + 1).padStart(2, '0')}
        </span>
        {/* Decorative: the link already reads the title, so the image alt would repeat it. */}
        <div aria-hidden className="shrink-0">
          <CourseThumb
            src={course.thumbnail}
            title={course.title}
            category={course.category}
            size="sm"
            decorative
            className="h-12 w-16 rounded-xl border border-line sm:h-14 sm:w-20"
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-ink">{course.title}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted">
            <Badge tone={statusTone(course.status)} dot>
              {statusLabel(course.status)}
            </Badge>
            <span className="font-mono tabular-nums sm:hidden">{plural(students, 'learner')}</span>
            {updated && <span className="font-mono tabular-nums">Updated {updated}</span>}
          </div>
        </div>
        <div className="hidden w-20 shrink-0 text-right sm:block">
          <p className="font-display text-[28px] leading-none tabular-nums text-ink">{students.toLocaleString()}</p>
          <p className="eyebrow mt-1 text-[10px] text-muted">{students === 1 ? 'learner' : 'learners'}</p>
        </div>
        <ArrowUpRightIcon
          className="h-4 w-4 shrink-0 text-faint transition-colors group-hover:text-ink"
          strokeWidth={1.8}
          aria-hidden
        />
      </Link>
    </li>
  );
}

function Pipeline({ counts, total }: { counts: Record<CourseStatus, number>; total: number }) {
  // Always list the main stages; rejected/reported only when present.
  const rows = STATUS_ORDER.filter((s) => counts[s] > 0 || s === 'approved' || s === 'pending' || s === 'draft');
  const summary = rows.map((s) => `${counts[s]} ${STATUS_META[s].label.toLowerCase()}`).join(', ');

  return (
    <Panel>
      <PanelHeader eyebrow="02 — Pipeline" title="Where your courses are" />
      <div className="flex h-2.5 gap-[3px] overflow-hidden rounded-full bg-paper-2" role="img" aria-label={summary}>
        {total > 0 &&
          STATUS_ORDER.filter((s) => counts[s] > 0).map((s) => (
            <span
              key={s}
              className={cn('h-full first:rounded-l-full last:rounded-r-full', STATUS_META[s].bar)}
              style={{ width: `${(counts[s] / total) * 100}%` }}
            />
          ))}
      </div>
      <dl className="mt-4 divide-y divide-line">
        {rows.map((s) => (
          <div key={s} className="flex items-center justify-between py-2.5">
            <dt className="flex items-center gap-2.5 text-sm text-ink-2">
              <span aria-hidden className={cn('h-2 w-2 rounded-full', STATUS_META[s].bar)} />
              {STATUS_META[s].label}
            </dt>
            <dd className="font-mono text-sm tabular-nums text-ink">{counts[s]}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

const QUICK_ACTIONS: {
  title: string;
  description: string;
  href: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}[] = [
  {
    title: 'Create a course',
    description: 'Cover, materials and an optional quiz',
    href: NEW_COURSE_HREF,
    icon: PlusIcon,
  },
  {
    title: 'Manage courses',
    description: 'Edit, submit for review or delete',
    href: COURSES_HREF,
    icon: PencilSquareIcon,
  },
  {
    title: 'Browse the catalog',
    description: 'See your published courses as learners do',
    href: '/courses',
    icon: GlobeAltIcon,
  },
];

function QuickActions() {
  return (
    <Panel padded={false} className="overflow-hidden">
      <PanelHeader eyebrow="03 — Shortcuts" title="Quick actions" className="mb-0 px-5 pb-3 pt-5 sm:px-6 sm:pt-6" />
      <ul className="divide-y divide-line border-t border-line">
        {QUICK_ACTIONS.map((action) => (
          <li key={action.title}>
            <Link
              href={action.href}
              className="group flex items-center gap-3.5 px-5 py-3.5 transition-colors hover:bg-paper-2/60 sm:px-6"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink-2 transition-colors group-hover:border-ink group-hover:text-ink">
                <action.icon className="h-[18px] w-[18px]" strokeWidth={1.6} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-ink">{action.title}</span>
                <span className="block text-xs text-muted">{action.description}</span>
              </span>
              <ArrowUpRightIcon
                className="h-4 w-4 shrink-0 text-faint transition-colors group-hover:text-ink"
                strokeWidth={1.8}
                aria-hidden
              />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const PUBLISHING_STEPS = [
  {
    title: 'Draft it',
    body: 'Add a title, a cover image and your materials: PDFs, images or YouTube videos. A quiz is optional.',
  },
  {
    title: 'Submit for review',
    body: 'When it is ready, send it to an admin. You can keep a course as a draft for as long as you like.',
  },
  {
    title: 'Go live',
    body: 'Once approved, the course appears in the public catalog and learners can enrol.',
  },
];

function FirstCourse() {
  return (
    <section className="on-night relative mt-10 overflow-hidden rounded-2xl bg-night text-bone">
      <div aria-hidden className="dot-grid-night pointer-events-none absolute inset-0 opacity-50" />
      <div className="relative grid gap-10 p-6 sm:p-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-16 lg:p-12">
        <div className="flex flex-col items-start">
          <Eyebrow tone="brand">Your studio is ready</Eyebrow>
          <h2 className="font-display mt-4 text-4xl leading-[0.95] sm:text-5xl">
            Publish your <em className="italic text-brand-on-night">first</em> course
          </h2>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-bone-muted">
            Build it at your own pace. Nothing goes live until an admin has reviewed it, so you can experiment freely.
          </p>
          <ButtonLink
            href={NEW_COURSE_HREF}
            variant="accent"
            size="lg"
            className="mt-8"
            leading={<PlusIcon className="h-4 w-4" strokeWidth={2} />}
          >
            Create your first course
          </ButtonLink>
        </div>
        <ol className="divide-y divide-night-line border-y border-night-line">
          {PUBLISHING_STEPS.map((step, i) => (
            <li key={step.title} className="flex gap-5 py-5">
              <span className="pt-0.5 font-mono text-xs tabular-nums text-brand-on-night">{String(i + 1).padStart(2, '0')}</span>
              <div className="min-w-0">
                <p className="font-medium text-bone">{step.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-bone-muted">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function OverviewSkeleton() {
  return (
    <div className="mt-10 space-y-6" role="status" aria-busy="true" aria-label="Loading your courses">
      <Skeleton className="h-[150px] w-full rounded-2xl" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Skeleton className="h-[420px] rounded-2xl" />
        <div className="space-y-6">
          <Skeleton className="h-[230px] rounded-2xl" />
          <Skeleton className="h-[166px] rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
