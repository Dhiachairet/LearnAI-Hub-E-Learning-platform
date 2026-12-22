'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type ComponentType, type SVGProps } from 'react';
import {
  AcademicCapIcon,
  ArrowPathIcon,
  ArrowRightIcon,
  BookOpenIcon,
  CheckBadgeIcon,
  ChevronRightIcon,
  InboxStackIcon,
  RectangleStackIcon,
  SparklesIcon,
  UserPlusIcon,
  UsersIcon,
} from '@heroicons/react/24/outline';
import DashboardShell from '@/app/components/DashboardShell';
import { adminNav } from '@/app/components/dashboard-nav';
import { CourseThumb } from '@/app/components/CourseThumb';
import {
  Badge,
  Button,
  ButtonLink,
  EmptyState,
  LevelBadge,
  Notice,
  PageHeader,
  Panel,
  PanelHeader,
  Skeleton,
  StatStrip,
  statusTone,
  type StatItem,
} from '@/app/components/ui';
import { authFetch, dashboardPathFor, getSessionUser, logout } from '@/app/lib/session';
import { cn } from '@/app/lib/cn';

type ActivityType = 'user' | 'course' | 'enrollment' | 'completion';

interface Activity {
  id: string;
  type: ActivityType;
  user: string;
  action: string;
  target?: string;
  time: string;
}

interface PendingCourse {
  _id: string;
  title: string;
  category: string;
  level: string;
  thumbnail: string;
  instructor: { _id: string; name: string } | null;
  materialsCount: number;
  quizCount: number;
  submittedAt: string;
}

interface Overview {
  pendingApprovals: number;
  users: { student: number; instructor: number; admin: number; unassigned: number; total: number; newThisWeek: number };
  courses: { draft: number; pending: number; approved: number; rejected: number; reported: number; total: number };
  enrollments: { total: number; completed: number; thisWeek: number };
  certificatesIssued: number;
  pendingCourses: PendingCourse[];
  recentActivities: Activity[];
}

const QUEUE_HREF = '/dashboard/admin/courses?status=pending';
const SIGN_IN = '/auth/signin?next=/dashboard/admin';

const activityIcon: Record<ActivityType, ComponentType<SVGProps<SVGSVGElement>>> = {
  user: UserPlusIcon,
  course: BookOpenIcon,
  enrollment: AcademicCapIcon,
  completion: CheckBadgeIcon,
};

const fmt = (n: number) => n.toLocaleString('en-US');
const plural = (n: number, one: string, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;

function greetingFor(date: Date) {
  const hour = date.getHours();
  if (hour < 5) return 'Working late';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function timeAgo(iso: string, now: number) {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const minutes = Math.floor(Math.max(0, now - then) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(then).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function AdminOverviewPage() {
  const router = useRouter();
  const [viewer, setViewer] = useState<{ name: string; greeting: string; today: string } | null>(null);
  const [data, setData] = useState<Overview | null>(null);
  const [loadedAt, setLoadedAt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // 403 on load means the token is no longer an admin's: retrying won't help.
  const [accessRevoked, setAccessRevoked] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setAccessRevoked(false);
    try {
      const res = await authFetch('/dashboard/admin/api/stats', { cache: 'no-store' });
      if (res.status === 401) {
        logout(SIGN_IN);
        return;
      }
      const json = await res.json().catch(() => null);
      if (!res.ok || !json) {
        if (res.status === 403) setAccessRevoked(true);
        throw new Error(json?.message || json?.error || 'Could not load the dashboard.');
      }
      setData(json as Overview);
      setLoadedAt(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const user = getSessionUser();
    if (!user) {
      router.replace(SIGN_IN);
      return;
    }
    if (user.role !== 'admin') {
      router.replace(dashboardPathFor(user.role));
      return;
    }
    const now = new Date();
    setViewer({
      name: user.name ?? '',
      greeting: greetingFor(now),
      today: now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }),
    });
    load();
  }, [load, router]);

  const pending = data?.pendingApprovals ?? 0;
  const firstName = viewer?.name.trim().split(/\s+/)[0];

  const placeholder = <span className="skeleton inline-block h-[0.8em] w-16 rounded-md align-middle" aria-hidden />;
  const stats: StatItem[] = [
    {
      label: 'People',
      icon: UsersIcon,
      value: data ? fmt(data.users.total) : placeholder,
      hint: data
        ? data.users.newThisWeek > 0
          ? `+${fmt(data.users.newThisWeek)} joined this week`
          : 'No new sign-ups this week'
        : undefined,
    },
    {
      label: 'Live courses',
      icon: RectangleStackIcon,
      value: data ? fmt(data.courses.approved) : placeholder,
      hint: data ? `${plural(data.courses.total, 'course')} in total` : undefined,
    },
    {
      label: 'Enrollments',
      icon: AcademicCapIcon,
      value: data ? fmt(data.enrollments.total) : placeholder,
      hint: data ? `${fmt(data.enrollments.completed)} completed` : undefined,
    },
    {
      label: 'In review',
      icon: InboxStackIcon,
      value: data ? fmt(pending) : placeholder,
      hint: data ? (pending > 0 ? 'Waiting for a decision' : 'The queue is clear') : undefined,
    },
  ];

  return (
    <DashboardShell role="admin" nav={adminNav(pending)} userName={viewer?.name || undefined}>
      <div className="space-y-8 lg:space-y-10">
        <PageHeader
          eyebrow={viewer ? `Console — ${viewer.today}` : 'Console'}
          title={
            viewer && firstName ? (
              <>
                {viewer.greeting}, <em>{firstName}</em>
              </>
            ) : (
              <>
                Admin <em>console</em>
              </>
            )
          }
          description={
            data
              ? pending > 0
                ? `${plural(pending, 'course')} ${pending === 1 ? 'is' : 'are'} waiting for review. Here's the rest of the platform at a glance.`
                : "Nothing is waiting for review. Here's the platform at a glance."
              : 'People, courses and learning across LearnAI Hub.'
          }
          actions={
            <>
              <ButtonLink href="/dashboard/admin/users" variant="outline" leading={<UsersIcon className="h-4 w-4" strokeWidth={1.8} />}>
                Manage users
              </ButtonLink>
              <ButtonLink
                href={QUEUE_HREF}
                variant={pending > 0 ? 'accent' : 'primary'}
                trailing={<ArrowRightIcon className="h-4 w-4" strokeWidth={1.8} />}
              >
                Review queue
              </ButtonLink>
            </>
          }
        />

        {error && (
          <Notice tone="danger" title="The dashboard didn't load">
            <p>{error}</p>
            {accessRevoked ? (
              <Button variant="outline" size="sm" className="mt-3" onClick={() => logout(SIGN_IN)}>
                Sign in again
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={load}
                loading={loading}
                leading={<ArrowPathIcon className="h-4 w-4" strokeWidth={1.8} />}
              >
                Try again
              </Button>
            )}
          </Notice>
        )}

        {!(error && !data) && <StatStrip items={stats} />}

        {(data || loading) && (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
            <ReviewQueue data={data} now={loadedAt} />
            <ActivityFeed data={data} now={loadedAt} />
          </div>
        )}

        {data && (
          <div className="grid gap-6 md:grid-cols-2">
            <Breakdown
              eyebrow="People"
              title="Who's on the platform"
              total={data.users.total}
              action={{ href: '/dashboard/admin/users', label: 'Manage users' }}
              rows={[
                { label: 'Students', value: data.users.student, href: '/dashboard/admin/users?role=student' },
                { label: 'Instructors', value: data.users.instructor, href: '/dashboard/admin/users?role=instructor' },
                { label: 'Admins', value: data.users.admin, href: '/dashboard/admin/users?role=admin' },
                ...(data.users.unassigned > 0
                  ? [{ label: 'No role yet', value: data.users.unassigned, href: '/dashboard/admin/users?role=none' }]
                  : []),
              ]}
            />
            <Breakdown
              eyebrow="Catalogue"
              title="Courses by status"
              total={data.courses.total}
              action={{ href: '/dashboard/admin/courses', label: 'All courses' }}
              footnote={`${plural(data.certificatesIssued, 'certificate')} issued · ${plural(data.enrollments.thisWeek, 'enrollment')} this week`}
              rows={(
                [
                  ['approved', 'Published'],
                  ['pending', 'In review'],
                  ['draft', 'Drafts'],
                  ['rejected', 'Rejected'],
                  ['reported', 'Reported'],
                ] as const
              ).map(([status, label]) => ({
                label,
                value: data.courses[status],
                href: `/dashboard/admin/courses?status=${status}`,
                status,
              }))}
            />
          </div>
        )}
      </div>
    </DashboardShell>
  );
}

function ReviewQueue({ data, now }: { data: Overview | null; now: number }) {
  const courses = data?.pendingCourses ?? [];
  const more = data ? data.pendingApprovals - courses.length : 0;

  return (
    <Panel padded={false} className="overflow-hidden">
      <div className="px-5 pt-5 sm:px-6 sm:pt-6">
        <PanelHeader
          eyebrow="Moderation"
          title="Awaiting review"
          description="Newest submissions from instructors, ready for a decision."
          actions={
            <Link href={QUEUE_HREF} className="link-underline inline-flex items-center gap-1 text-sm font-medium text-ink">
              Open queue
              <ArrowRightIcon className="h-3.5 w-3.5" strokeWidth={1.8} />
            </Link>
          }
        />
      </div>

      {!data ? (
        <ul className="divide-y divide-line border-t border-line" aria-busy="true">
          {Array.from({ length: 3 }).map((_, i) => (
            <li key={i} className="flex items-center gap-4 px-5 py-4 sm:px-6">
              <Skeleton className="h-4 w-6" />
              <Skeleton className="hidden h-12 w-[72px] rounded-lg sm:block" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </li>
          ))}
        </ul>
      ) : courses.length === 0 ? (
        <div className="px-5 pb-5 sm:px-6 sm:pb-6">
          <EmptyState
            compact
            icon={CheckBadgeIcon}
            title="The queue is clear"
            description="When an instructor submits a course for review, it will show up here."
            action={
              <ButtonLink href="/dashboard/admin/courses" variant="outline" size="sm">
                See all courses
              </ButtonLink>
            }
          />
        </div>
      ) : (
        <>
          <ol className="divide-y divide-line border-t border-line">
            {courses.map((course, i) => (
              <li key={course._id}>
                <Link
                  href={QUEUE_HREF}
                  className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-paper-2/60 sm:px-6"
                >
                  <span className="w-6 shrink-0 font-mono text-xs tabular-nums text-faint">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  {course.thumbnail ? (
                    <CourseThumb
                      src={course.thumbnail}
                      title={course.title}
                      category={course.category}
                      size="sm"
                      decorative
                      className="hidden h-12 w-[72px] shrink-0 rounded-lg border border-line sm:block"
                    />
                  ) : (
                    <span
                      aria-hidden
                      className="dot-grid hidden h-12 w-[72px] shrink-0 items-center justify-center rounded-lg border border-line bg-paper-2 font-display text-2xl italic text-ink/70 sm:flex"
                    >
                      {course.title.trim().charAt(0).toUpperCase() || '·'}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-ink">{course.title}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                      <span className="truncate">by {course.instructor?.name || 'Unknown instructor'}</span>
                      {course.category && (
                        <>
                          <span aria-hidden className="text-faint">·</span>
                          <span>{course.category}</span>
                        </>
                      )}
                      <span aria-hidden className="text-faint">·</span>
                      <span>
                        {plural(course.materialsCount, 'lesson')}
                        {course.quizCount > 0 ? `, ${plural(course.quizCount, 'quiz question')}` : ''}
                      </span>
                    </p>
                  </div>
                  <div className="hidden shrink-0 flex-col items-end gap-1.5 md:flex">
                    <LevelBadge level={course.level} />
                    <time dateTime={course.submittedAt} className="font-mono text-[11px] text-muted">
                      {timeAgo(course.submittedAt, now)}
                    </time>
                  </div>
                  <ChevronRightIcon
                    className="h-4 w-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-ink"
                    strokeWidth={1.8}
                  />
                </Link>
              </li>
            ))}
          </ol>
          {more > 0 && (
            <Link
              href={QUEUE_HREF}
              className="flex items-center justify-between border-t border-line px-5 py-3.5 text-sm text-muted transition-colors hover:bg-paper-2/60 hover:text-ink sm:px-6"
            >
              <span>+ {plural(more, 'more course')} in the queue</span>
              <ArrowRightIcon className="h-4 w-4" strokeWidth={1.8} />
            </Link>
          )}
        </>
      )}
    </Panel>
  );
}

function ActivityFeed({ data, now }: { data: Overview | null; now: number }) {
  const items = data?.recentActivities ?? [];

  return (
    <Panel padded={false} className="overflow-hidden">
      <div className="px-5 pt-5 sm:px-6 sm:pt-6">
        <PanelHeader eyebrow="Activity" title="Latest on the platform" />
      </div>

      {!data ? (
        <ul className="divide-y divide-line border-t border-line" aria-busy="true">
          {Array.from({ length: 4 }).map((_, i) => (
            <li key={i} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
              <Skeleton className="h-8 w-8 rounded-full" />
              <Skeleton className="h-3.5 flex-1" />
            </li>
          ))}
        </ul>
      ) : items.length === 0 ? (
        <div className="px-5 pb-5 sm:px-6 sm:pb-6">
          <EmptyState
            compact
            icon={SparklesIcon}
            title="Quiet so far"
            description="Sign-ups, new courses and enrollments will appear here."
          />
        </div>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {items.map((item) => {
            const Icon = activityIcon[item.type];
            const quoted = item.type !== 'user' && item.target;
            return (
              <li key={item.id} className="flex items-start gap-3 px-5 py-3.5 sm:px-6">
                <span
                  className={cn(
                    'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border',
                    item.type === 'completion'
                      ? 'border-transparent bg-brand-soft text-brand-ink'
                      : 'border-line bg-paper-2 text-ink-2',
                  )}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.7} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-snug text-ink-2 [overflow-wrap:anywhere]">
                    <span className="font-medium text-ink">{item.user}</span> {item.action}{' '}
                    {item.target &&
                      (quoted ? <span className="text-ink">“{item.target}”</span> : <span>{item.target}</span>)}
                  </p>
                  <time dateTime={item.time} className="mt-1 block font-mono text-[11px] text-muted">
                    {timeAgo(item.time, now)}
                  </time>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

type BreakdownRow = { label: string; value: number; href: string; status?: string };

/** Labelled rows with a single-hue share bar each — counts and percentages are always written out. */
function Breakdown({
  eyebrow,
  title,
  total,
  rows,
  action,
  footnote,
}: {
  eyebrow: string;
  title: string;
  total: number;
  rows: BreakdownRow[];
  action: { href: string; label: string };
  footnote?: string;
}) {
  return (
    <Panel padded={false} className="flex flex-col overflow-hidden">
      <div className="px-5 pt-5 sm:px-6 sm:pt-6">
        <PanelHeader
          eyebrow={eyebrow}
          title={title}
          actions={
            <Link href={action.href} className="link-underline inline-flex items-center gap-1 text-sm font-medium text-ink">
              {action.label}
              <ArrowRightIcon className="h-3.5 w-3.5" strokeWidth={1.8} />
            </Link>
          }
        />
      </div>
      <ul className="flex-1 divide-y divide-line border-t border-line">
        {rows.map((row) => {
          const share = total > 0 ? Math.round((row.value / total) * 100) : 0;
          return (
            <li key={row.label}>
              <Link
                href={row.href}
                className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-3 transition-colors hover:bg-paper-2/60 sm:px-6"
              >
                <span className="flex min-w-0 items-center gap-2 text-sm text-ink">
                  {row.status ? (
                    <Badge tone={statusTone(row.status)} dot>
                      {row.label}
                    </Badge>
                  ) : (
                    row.label
                  )}
                </span>
                <span className="font-mono text-xs tabular-nums text-muted">
                  <span className="text-sm text-ink">{fmt(row.value)}</span>
                  <span className="ml-2 inline-block w-9 text-right">{share}%</span>
                </span>
                <span aria-hidden className="col-span-2 block h-1 overflow-hidden rounded-full bg-paper-2">
                  <span
                    className="block h-full rounded-full bg-ink transition-[width] duration-700 ease-out group-hover:bg-ink-2"
                    style={{ width: `${row.value > 0 ? Math.max(share, 2) : 0}%` }}
                  />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {footnote && <p className="border-t border-line px-5 py-3 font-mono text-[11px] text-muted sm:px-6">{footnote}</p>}
    </Panel>
  );
}
