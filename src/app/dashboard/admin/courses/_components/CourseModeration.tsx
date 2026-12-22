'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowPathIcon,
  CheckCircleIcon,
  ClockIcon,
  FlagIcon,
  ListBulletIcon,
  MagnifyingGlassIcon,
  RectangleStackIcon,
  Squares2X2Icon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import DashboardShell from '@/app/components/DashboardShell';
import { adminNav } from '@/app/components/dashboard-nav';
import {
  Button,
  EmptyState,
  Input,
  Notice,
  PageHeader,
  PageLoader,
  Panel,
  SegmentedTabs,
  Select,
  Skeleton,
  StatStrip,
  type SegmentedItem,
} from '@/app/components/ui';
import { authFetch, clearToken, dashboardPathFor, getSessionUser, logout } from '@/app/lib/session';
import { CourseList } from './CourseList';
import { CourseReviewModal } from './CourseReviewModal';
import { CourseTiles } from './CourseTiles';
import { DeleteCourseModal } from './DeleteCourseModal';
import { Pagination } from './Pagination';
import {
  COURSES_API,
  DELETED_INSTRUCTOR,
  NO_INSTRUCTOR_FILTER,
  PAGE_SIZE,
  deriveStats,
  formatCount,
  instructorOf,
  joinMeta,
  matchesInstructor,
  matchesQuery,
  parseStatusFilter,
  plural,
  readError,
  statusChangeMessage,
  type AdminCourse,
  type BusyKind,
  type CourseInstructor,
  type CourseStats,
  type CourseStatus,
  type CoursesResponse,
  type StatusFilter,
} from './course-utils';

/** Sign-in link that returns to this exact view, ?status= included. */
const signInHref = () => `/auth/signin?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
const VIEW_KEY = 'learnai:admin-courses-view';

type ViewMode = 'list' | 'tiles';
type LoadMode = 'initial' | 'refresh' | 'silent';

type FlashNotice = {
  id: number;
  tone: 'success' | 'danger' | 'info' | 'warning';
  title?: string;
  message: string;
  /** The course the message is about, so the review dialog can show it too */
  courseId?: string;
  undo?: { courseId: string; to: CourseStatus };
};

const STATUS_TABS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'reported', label: 'Reported' },
  { value: 'draft', label: 'Draft' },
];

const VIEW_TABS: SegmentedItem<ViewMode>[] = [
  {
    value: 'list',
    label: (
      <>
        <ListBulletIcon className="h-4 w-4" strokeWidth={1.8} aria-hidden />
        <span className="sr-only">List view</span>
      </>
    ),
  },
  {
    value: 'tiles',
    label: (
      <>
        <Squares2X2Icon className="h-4 w-4" strokeWidth={1.8} aria-hidden />
        <span className="sr-only">Tile view</span>
      </>
    ),
  },
];

function withoutKey<T>(record: Record<string, T>, key: string) {
  const next = { ...record };
  delete next[key];
  return next;
}

export default function CourseModeration() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [ready, setReady] = useState(false);
  const [userName, setUserName] = useState<string>();

  const [courses, setCourses] = useState<AdminCourse[]>([]);
  const [apiStats, setApiStats] = useState<Partial<CourseStats> | null>(null);
  const [instructors, setInstructors] = useState<CourseInstructor[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  // 403 on load means the token is no longer an admin's: retrying won't help.
  const [accessRevoked, setAccessRevoked] = useState(false);

  // The status tab mirrors ?status= so links like ?status=pending open the queue.
  const urlStatus = parseStatusFilter(searchParams.get('status'));
  const [status, setStatus] = useState<StatusFilter>(urlStatus);
  const [syncedUrlStatus, setSyncedUrlStatus] = useState<StatusFilter>(urlStatus);
  const [search, setSearch] = useState('');
  const [instructorFilter, setInstructorFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [view, setView] = useState<ViewMode>('list');

  // Follow URL changes made outside this page (sidebar link, back/forward).
  if (urlStatus !== syncedUrlStatus) {
    setSyncedUrlStatus(urlStatus);
    setStatus(urlStatus);
    setPage(1);
  }

  const [busy, setBusy] = useState<Record<string, BusyKind>>({});
  const [notice, setNotice] = useState<FlashNotice | null>(null);
  const noticeSeq = useRef(0);

  const [reviewId, setReviewId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ course: AdminCourse; fromReview: boolean } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadSeq = useRef(0);
  const listTop = useRef<HTMLDivElement>(null);

  const flash = useCallback((next: Omit<FlashNotice, 'id'>) => {
    noticeSeq.current += 1;
    setNotice({ ...next, id: noticeSeq.current });
  }, []);

  const handleUnauthorized = useCallback(() => {
    clearToken();
    router.replace(signInHref());
  }, [router]);

  const load = useCallback(
    async (mode: LoadMode = 'initial') => {
      const seq = ++loadSeq.current;
      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      let forbidden = false;
      try {
        const res = await authFetch(COURSES_API, { cache: 'no-store' });
        const body: CoursesResponse = await res.json().catch(() => ({}));
        if (seq !== loadSeq.current) return;
        if (res.status === 401) {
          handleUnauthorized();
          return;
        }
        if (!res.ok) {
          forbidden = res.status === 403;
          throw new Error(
            readError(
              body,
              res.status === 403 ? 'This page is for admin accounts only.' : "We couldn't load the courses. Please try again.",
            ),
          );
        }
        setCourses(Array.isArray(body.courses) ? body.courses.filter((course) => course && course._id) : []);
        setApiStats(body.stats ?? null);
        setInstructors(Array.isArray(body.instructors) ? body.instructors : []);
        setLoadError(null);
        setAccessRevoked(false);
      } catch (err) {
        if (seq !== loadSeq.current) return;
        // A failed background refresh after an action keeps the current list.
        if (mode !== 'silent') {
          setAccessRevoked(forbidden);
          setLoadError(err instanceof Error && err.message ? err.message : "We couldn't load the courses. Please try again.");
        }
      } finally {
        if (seq === loadSeq.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [handleUnauthorized],
  );

  useEffect(() => {
    const user = getSessionUser();
    if (!user) {
      router.replace(signInHref());
      return;
    }
    if (user.role !== 'admin') {
      router.replace(dashboardPathFor(user.role));
      return;
    }
    setUserName(user.name);
    setReady(true);
    void load('initial');
  }, [load, router]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_KEY);
      if (saved === 'list' || saved === 'tiles') setView(saved);
    } catch {
      /* storage unavailable */
    }
  }, []);

  // Success messages fade on their own; errors stay until dismissed.
  useEffect(() => {
    if (!notice || notice.tone !== 'success') return;
    const { id } = notice;
    const timer = window.setTimeout(
      () => setNotice((current) => (current?.id === id ? null : current)),
      notice.undo ? 9000 : 6000,
    );
    return () => window.clearTimeout(timer);
  }, [notice]);

  // ── Derived data ─────────────────────────────────────────────
  const query = search.trim().toLowerCase();

  const scoped = useMemo(
    () => courses.filter((course) => matchesQuery(course, query) && matchesInstructor(course, instructorFilter)),
    [courses, query, instructorFilter],
  );

  const counts = useMemo(() => {
    const out: Record<StatusFilter, number> = { all: scoped.length, pending: 0, approved: 0, rejected: 0, reported: 0, draft: 0 };
    for (const course of scoped) {
      if (course.status in out) out[course.status] += 1;
    }
    return out;
  }, [scoped]);

  const filtered = useMemo(
    () => (status === 'all' ? scoped : scoped.filter((course) => course.status === status)),
    [scoped, status],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(start, start + PAGE_SIZE);

  // Keep the page in range when the list shrinks (approve/delete on the last page).
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  // Counted from the list (not the API snapshot) so the strip, the tab counts and
  // the sidebar badge agree right after an approve or delete.
  const stats = useMemo(() => deriveStats(courses, apiStats), [apiStats, courses]);
  const flagged = stats.rejectedCourses + stats.reportedCourses;

  const instructorOptions = useMemo(() => {
    const map = new Map<string, { id: string; name: string; count: number }>();
    for (const instructor of instructors) {
      if (!instructor?._id) continue;
      const id = String(instructor._id);
      map.set(id, { id, name: instructor.name?.trim() || instructor.email || 'Unnamed instructor', count: 0 });
    }
    let orphaned = 0;
    for (const course of courses) {
      const instructor = instructorOf(course);
      if (!instructor) {
        orphaned += 1;
        continue;
      }
      const entry = map.get(instructor.id) ?? { id: instructor.id, name: instructor.name, count: 0 };
      entry.count += 1;
      map.set(instructor.id, entry);
    }
    return {
      // The API lists every instructor; only those with courses are useful as a filter.
      list: [...map.values()].filter((option) => option.count > 0).sort((a, b) => a.name.localeCompare(b.name)),
      orphaned,
    };
  }, [courses, instructors]);

  // Drop an instructor filter whose option no longer exists (e.g. their last course was deleted).
  const instructorFilterStale =
    !loading &&
    instructorFilter !== 'all' &&
    (instructorFilter === NO_INSTRUCTOR_FILTER
      ? instructorOptions.orphaned === 0
      : !instructorOptions.list.some((option) => option.id === instructorFilter));
  useEffect(() => {
    if (instructorFilterStale) {
      setInstructorFilter('all');
      setPage(1);
    }
  }, [instructorFilterStale]);

  const reviewCourse = reviewId ? (courses.find((course) => course._id === reviewId) ?? null) : null;
  const filtersActive = query !== '' || instructorFilter !== 'all' || status !== 'all';

  // ── Filters ──────────────────────────────────────────────────
  const scrollToList = () => listTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const changeStatusFilter = (next: StatusFilter) => {
    setStatus(next);
    setPage(1);
    const params = new URLSearchParams(window.location.search);
    if (next === 'all') params.delete('status');
    else params.set('status', next);
    const qs = params.toString();
    window.history.replaceState(null, '', qs ? `${pathname}?${qs}` : pathname);
  };

  const changeView = (next: ViewMode) => {
    setView(next);
    try {
      window.localStorage.setItem(VIEW_KEY, next);
    } catch {
      /* storage unavailable */
    }
  };

  const clearFilters = () => {
    setSearch('');
    setInstructorFilter('all');
    changeStatusFilter('all');
  };

  const goToPage = (next: number) => {
    setPage(Math.min(Math.max(1, next), totalPages));
    scrollToList();
  };

  // ── Actions ──────────────────────────────────────────────────
  const changeStatus = useCallback(
    async (course: AdminCourse, to: CourseStatus, { undoable = true }: { undoable?: boolean } = {}) => {
      const from = course.status;
      if (from === to) return;
      setBusy((current) => ({ ...current, [course._id]: to }));
      try {
        const res = await authFetch(COURSES_API, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: course._id, status: to }),
        });
        const body = await res.json().catch(() => ({}));
        if (res.status === 401) {
          handleUnauthorized();
          return;
        }
        if (res.status === 404) {
          setCourses((current) => current.filter((c) => c._id !== course._id));
          flash({ tone: 'info', message: `“${course.title}” no longer exists. It may have been deleted elsewhere.` });
          void load('silent');
          return;
        }
        if (!res.ok) throw new Error(readError(body, `We couldn't update “${course.title}”. Please try again.`));

        setCourses((current) =>
          current.map((c) => (c._id === course._id ? { ...c, status: to, updatedAt: new Date().toISOString() } : c)),
        );
        flash({
          tone: 'success',
          message: statusChangeMessage(course.title, from, to),
          courseId: course._id,
          undo: undoable ? { courseId: course._id, to: from } : undefined,
        });
        void load('silent');
      } catch (err) {
        flash({
          tone: 'danger',
          title: "That change didn't go through",
          message: err instanceof Error && err.message ? err.message : 'Please try again.',
          courseId: course._id,
        });
      } finally {
        setBusy((current) => withoutKey(current, course._id));
      }
    },
    [flash, handleUnauthorized, load],
  );

  const onChangeStatus = useCallback(
    (course: AdminCourse, to: CourseStatus) => {
      void changeStatus(course, to);
    },
    [changeStatus],
  );

  const undo = (action: NonNullable<FlashNotice['undo']>) => {
    const course = courses.find((c) => c._id === action.courseId);
    if (course) void changeStatus(course, action.to, { undoable: false });
  };

  const openReview = useCallback((course: AdminCourse) => setReviewId(course._id), []);
  const closeReview = useCallback(() => setReviewId(null), []);

  // Only one dialog at a time: the review closes while the delete confirm is
  // open and comes back if the delete is cancelled.
  const requestDelete = useCallback(
    (course: AdminCourse) => {
      setDeleteError(null);
      setDeleteTarget({ course, fromReview: reviewId === course._id });
      setReviewId(null);
    },
    [reviewId],
  );

  const cancelDelete = useCallback(() => {
    if (deleting) return;
    if (deleteTarget?.fromReview) setReviewId(deleteTarget.course._id);
    setDeleteTarget(null);
    setDeleteError(null);
  }, [deleting, deleteTarget]);

  const confirmDelete = useCallback(async () => {
    if (!deleteTarget) return;
    const { course } = deleteTarget;
    setDeleting(true);
    setDeleteError(null);
    setBusy((current) => ({ ...current, [course._id]: 'delete' }));
    try {
      const res = await authFetch(`${COURSES_API}?id=${encodeURIComponent(course._id)}`, { method: 'DELETE' });
      const body = await res.json().catch(() => ({}));
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok && res.status !== 404) {
        throw new Error(readError(body, "We couldn't delete this course. Please try again."));
      }
      setCourses((current) => current.filter((c) => c._id !== course._id));
      setDeleteTarget(null);
      flash(
        res.status === 404
          ? { tone: 'info', message: `“${course.title}” was already deleted.` }
          : { tone: 'success', message: `“${course.title}” was deleted.` },
      );
      void load('silent');
    } catch (err) {
      setDeleteError(err instanceof Error && err.message ? err.message : 'Please try again.');
    } finally {
      setDeleting(false);
      setBusy((current) => withoutKey(current, course._id));
    }
  }, [deleteTarget, flash, handleUnauthorized, load]);

  // ── Render ───────────────────────────────────────────────────
  if (!ready) {
    return (
      <div className="min-h-screen bg-paper">
        <PageLoader label="Checking your access" />
      </div>
    );
  }

  const renderNotice = (className?: string) =>
    notice ? (
      <Notice
        key={notice.id}
        tone={notice.tone}
        title={notice.title}
        onDismiss={() => setNotice(null)}
        className={className}
      >
        {notice.message}
        {notice.undo && (
          <>
            {' '}
            <button
              type="button"
              onClick={() => notice.undo && undo(notice.undo)}
              disabled={Boolean(busy[notice.undo.courseId])}
              className="font-semibold underline underline-offset-2 hover:no-underline disabled:opacity-50"
            >
              Undo
            </button>
          </>
        )}
      </Notice>
    ) : null;

  const showInitialSkeleton = loading && courses.length === 0;
  const fatalError = Boolean(loadError) && courses.length === 0 && !loading;
  const queueIsClear = status === 'pending' && query === '' && instructorFilter === 'all';

  const tabItems: SegmentedItem<StatusFilter>[] = STATUS_TABS.map((tab) => ({
    ...tab,
    count: showInitialSkeleton ? undefined : counts[tab.value],
  }));

  return (
    <DashboardShell role="admin" nav={adminNav(stats.pendingCourses)} userName={userName}>
      <div className="space-y-8 sm:space-y-10">
        <PageHeader
          eyebrow="Admin · Moderation"
          title={
            <>
              Course <em>moderation</em>
            </>
          }
          description="Review what instructors submit, keep the catalog healthy, and step in when a course is reported."
          actions={
            <>
              <Button
                variant="outline"
                size="icon"
                onClick={() => void load('refresh')}
                loading={refreshing}
                disabled={showInitialSkeleton}
                aria-label="Refresh courses"
                title="Refresh"
                leading={<ArrowPathIcon className="h-[18px] w-[18px]" strokeWidth={1.7} />}
              />
              <Button
                variant={stats.pendingCourses > 0 ? 'accent' : 'outline'}
                onClick={() => {
                  changeStatusFilter('pending');
                  scrollToList();
                }}
                leading={<ClockIcon className="h-[18px] w-[18px]" strokeWidth={1.7} />}
              >
                Review pending
                {stats.pendingCourses > 0 && (
                  <span className="rounded-full bg-ink/10 px-1.5 py-0.5 font-mono text-[11px] leading-none tabular-nums">
                    {formatCount(stats.pendingCourses)}
                  </span>
                )}
              </Button>
            </>
          }
        />

        {showInitialSkeleton ? (
          <Skeleton className="h-[304px] w-full rounded-2xl sm:h-[332px] lg:h-[166px]" />
        ) : fatalError ? null : (
          // Four cells: a fifth gets too narrow for the serif numerals between 1024 and ~1120px.
          <StatStrip
            items={[
              {
                label: 'Courses',
                value: formatCount(stats.totalCourses),
                hint: joinMeta(
                  plural(stats.totalEnrollments, 'enrollment'),
                  stats.draftCourses ? `${plural(stats.draftCourses, 'draft')} not submitted` : 'no drafts',
                ),
                icon: RectangleStackIcon,
              },
              {
                label: 'Pending',
                value: formatCount(stats.pendingCourses),
                hint: stats.pendingCourses ? 'Waiting for review' : 'Queue is clear',
                icon: ClockIcon,
              },
              {
                label: 'Approved',
                value: formatCount(stats.approvedCourses),
                hint: 'Live in the catalog',
                icon: CheckCircleIcon,
              },
              {
                label: 'Flagged',
                value: formatCount(flagged),
                hint: `${formatCount(stats.rejectedCourses)} rejected · ${formatCount(stats.reportedCourses)} reported`,
                icon: FlagIcon,
              },
            ]}
          />
        )}

        {loadError && (
          <Notice
            tone="danger"
            title="Couldn't load courses"
            onDismiss={courses.length ? () => setLoadError(null) : undefined}
          >
            {loadError}{' '}
            {accessRevoked ? (
              <button
                type="button"
                onClick={() => logout(signInHref())}
                className="font-semibold underline underline-offset-2 hover:no-underline"
              >
                Sign in again
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void load(courses.length ? 'refresh' : 'initial')}
                className="font-semibold underline underline-offset-2 hover:no-underline"
              >
                Try again
              </button>
            )}
          </Notice>
        )}

        {!fatalError && (
          <section aria-labelledby="course-list-heading" className="space-y-4">
            <h2 id="course-list-heading" className="sr-only">
              Courses
            </h2>

            <div ref={listTop} className="scroll-mt-24 lg:scroll-mt-8">
              <SegmentedTabs
                items={tabItems}
                value={status}
                onChange={changeStatusFilter}
                ariaLabel="Filter courses by status"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_16rem]">
              <Input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search title, description or instructor"
                aria-label="Search courses"
                leading={<MagnifyingGlassIcon strokeWidth={1.7} />}
              />
              <Select
                value={instructorFilter}
                onChange={(e) => {
                  setInstructorFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by instructor"
              >
                <option value="all">All instructors</option>
                {instructorOptions.orphaned > 0 && (
                  <option value={NO_INSTRUCTOR_FILTER}>
                    {DELETED_INSTRUCTOR} ({instructorOptions.orphaned})
                  </option>
                )}
                {instructorOptions.list.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name} ({option.count})
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex min-h-9 items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <p className="font-mono text-xs tabular-nums text-muted" aria-live="polite">
                  {showInitialSkeleton
                    ? 'Loading courses…'
                    : `${plural(filtered.length, 'course')}${filtersActive ? ' match' : ''}`}
                </p>
                {filtersActive && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearFilters}
                    leading={<XMarkIcon className="h-3.5 w-3.5" strokeWidth={1.8} />}
                  >
                    Clear filters
                  </Button>
                )}
              </div>
              <SegmentedTabs items={VIEW_TABS} value={view} onChange={changeView} size="sm" ariaLabel="Layout" />
            </div>

            {notice && (
              <div className="sticky top-20 z-30 lg:top-6">
                {renderNotice('animate-fade-up shadow-[0_16px_40px_-24px_rgb(20_42_79/0.45)]')}
              </div>
            )}

            {showInitialSkeleton ? (
              <ListSkeleton />
            ) : pageItems.length === 0 ? (
              courses.length === 0 ? (
                <EmptyState
                  icon={RectangleStackIcon}
                  title="No courses yet"
                  description="Courses show up here as soon as instructors create them."
                />
              ) : queueIsClear ? (
                <EmptyState
                  icon={CheckCircleIcon}
                  title="The queue is clear"
                  description="Nothing is waiting for review. New submissions will appear here."
                  action={
                    <Button variant="outline" onClick={() => changeStatusFilter('all')}>
                      Show all courses
                    </Button>
                  }
                />
              ) : (
                <EmptyState
                  icon={MagnifyingGlassIcon}
                  title="Nothing matches"
                  description="Try a different search, status or instructor."
                  action={
                    <Button variant="outline" onClick={clearFilters}>
                      Clear filters
                    </Button>
                  }
                />
              )
            ) : view === 'list' ? (
              <CourseList
                courses={pageItems}
                startIndex={start}
                busy={busy}
                onReview={openReview}
                onChangeStatus={onChangeStatus}
                onDelete={requestDelete}
              />
            ) : (
              <CourseTiles
                courses={pageItems}
                startIndex={start}
                busy={busy}
                onReview={openReview}
                onChangeStatus={onChangeStatus}
                onDelete={requestDelete}
              />
            )}

            {!showInitialSkeleton && totalPages > 1 && (
              <Pagination
                page={currentPage}
                totalPages={totalPages}
                total={filtered.length}
                pageSize={PAGE_SIZE}
                onChange={goToPage}
              />
            )}
          </section>
        )}
      </div>

      <CourseReviewModal
        course={reviewCourse}
        busy={reviewCourse ? busy[reviewCourse._id] : undefined}
        notice={notice && reviewCourse && notice.courseId === reviewCourse._id ? renderNotice() : undefined}
        onClose={closeReview}
        onChangeStatus={onChangeStatus}
        onDelete={requestDelete}
      />

      <DeleteCourseModal
        course={deleteTarget?.course ?? null}
        deleting={deleting}
        error={deleteError}
        onCancel={cancelDelete}
        onConfirm={() => void confirmDelete()}
      />
    </DashboardShell>
  );
}

function ListSkeleton() {
  return (
    <Panel padded={false} className="divide-y divide-line overflow-hidden" aria-hidden>
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-4 sm:px-5">
          <Skeleton className="aspect-[4/3] w-[4.5rem] shrink-0 rounded-xl sm:w-28" />
          <div className="min-w-0 flex-1 space-y-2.5">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-5 w-3/4 max-w-md" />
            <Skeleton className="h-3 w-40" />
          </div>
          <Skeleton className="hidden h-8 w-44 rounded-full md:block" />
        </div>
      ))}
    </Panel>
  );
}
