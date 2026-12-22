'use client';

import { Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowPathIcon,
  BookOpenIcon,
  CheckCircleIcon,
  ClockIcon,
  ListBulletIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  Squares2X2Icon,
  UsersIcon,
} from '@heroicons/react/24/outline';
import DashboardShell from '@/app/components/DashboardShell';
import { instructorNav } from '@/app/components/dashboard-nav';
import {
  Button,
  EmptyState,
  Input,
  Notice,
  PageHeader,
  PageLoader,
  SegmentedTabs,
  StatStrip,
  type SegmentedItem,
} from '@/app/components/ui';
import { authFetch, dashboardPathFor, getSessionUser, logout } from '@/app/lib/session';
import {
  STATUS_LABEL,
  StatusConflictError,
  isCourseStatus,
  normalizeCourse,
  plural,
  readError,
  type CoursePayload,
  type CourseStatus,
  type InstructorCourse,
} from './_components/course-model';
import { CourseEditor } from './_components/CourseEditor';
import { CourseGrid, CourseRows, ListSkeleton, Pagination } from './_components/CourseList';
import { DeleteCourseModal } from './_components/DeleteCourseModal';

const API = '/dashboard/instructor/api/courses';
const SIGN_IN = '/auth/signin?next=/dashboard/instructor/courses';
const PAGE_SIZE = 12;

type Filter = 'all' | CourseStatus;
type View = 'list' | 'grid';
type Flash = { tone: 'success' | 'warning'; text: string };
type DialogState = { key: number; open: boolean; course: InstructorCourse | null };

const FILTER_LABEL: Record<Filter, string> = {
  all: 'All',
  draft: 'Drafts',
  pending: 'In review',
  approved: 'Published',
  rejected: 'Rejected',
  reported: 'Reported',
};

export default function InstructorCoursesPage() {
  return (
    <DashboardShell role="instructor" nav={instructorNav}>
      <Suspense fallback={<PageLoader label="Loading your courses" />}>
        <InstructorCourses />
      </Suspense>
    </DashboardShell>
  );
}

function InstructorCourses() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const wantsNew = searchParams.get('new') === '1';

  const [authorized, setAuthorized] = useState(false);
  const [courses, setCourses] = useState<InstructorCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<{ message: string; signIn?: boolean } | null>(null);

  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [view, setView] = useState<View>('list');
  const [page, setPage] = useState(1);

  // `key` changes on every open so each editing session starts from clean state.
  const [editor, setEditor] = useState<DialogState>({ key: 0, open: false, course: null });
  const [deletion, setDeletion] = useState<DialogState>({ key: 0, open: false, course: null });
  const [flash, setFlash] = useState<Flash | null>(null);

  const load = useCallback(async (opts: { silent?: boolean } = {}) => {
    if (!opts.silent) setLoading(true);
    try {
      const res = await authFetch(API, { cache: 'no-store' });
      if (res.status === 401) {
        setLoadError({ message: 'Your session has expired. Sign in again to manage your courses.', signIn: true });
        return;
      }
      if (res.status === 403) {
        setLoadError({
          message: await readError(res, 'Your account no longer has instructor access. Sign in again.'),
          signIn: true,
        });
        return;
      }
      if (!res.ok) {
        setLoadError({ message: await readError(res, 'Something went wrong on our side. Please try again.') });
        return;
      }
      const data = await res.json();
      const list: Record<string, unknown>[] = Array.isArray(data?.courses) ? data.courses : [];
      setCourses(list.map((raw) => normalizeCourse(raw)).filter((c) => c._id));
      setLoadError(null);
    } catch {
      setLoadError({ message: 'Network error. Check your connection and try again.' });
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
    if (user.role !== 'instructor') {
      router.replace(dashboardPathFor(user.role));
      return;
    }
    setAuthorized(true);
    void load();
  }, [router, load]);

  const openCreate = useCallback(() => {
    setEditor((prev) => ({ key: prev.key + 1, open: true, course: null }));
  }, []);

  const openEdit = useCallback((course: InstructorCourse) => {
    setEditor((prev) => ({ key: prev.key + 1, open: true, course }));
  }, []);

  const closeEditor = useCallback(() => setEditor((prev) => ({ ...prev, open: false })), []);

  const askDelete = useCallback((course: InstructorCourse) => {
    setDeletion((prev) => ({ key: prev.key + 1, open: true, course }));
  }, []);

  const closeDelete = useCallback(() => setDeletion((prev) => ({ ...prev, open: false })), []);

  // /dashboard/instructor/courses?new=1 opens the create dialog, then cleans the URL.
  useEffect(() => {
    if (!authorized || !wantsNew) return;
    openCreate();
    router.replace(pathname, { scroll: false });
  }, [authorized, wantsNew, openCreate, router, pathname]);

  useEffect(() => {
    if (!flash) return;
    const timer = window.setTimeout(() => setFlash(null), 5000);
    return () => window.clearTimeout(timer);
  }, [flash]);

  const saveCourse = useCallback(
    async (payload: CoursePayload, courseId?: string) => {
      const res = await authFetch(API, {
        method: courseId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(courseId ? { id: courseId, ...payload } : payload),
      }).catch(() => {
        throw new Error('Network error. Check your connection and try again.');
      });
      if (res.status === 401) throw new Error('Your session has expired. Sign in again, then save.');
      if (res.status === 409) {
        // The status changed after the editor opened. Refresh the list underneath and
        // let the editor catch up, so the instructor's edits are not lost.
        const data = (await res.clone().json().catch(() => ({}))) as { currentStatus?: unknown };
        void load({ silent: true });
        if (isCourseStatus(data.currentStatus)) {
          throw new StatusConflictError(await readError(res, 'This course changed after you opened it.'), data.currentStatus);
        }
      }
      if (!res.ok) {
        throw new Error(await readError(res, courseId ? 'Could not save your changes.' : 'Could not create the course.'));
      }
      const data = await res.json().catch(() => ({}));
      const savedStatus: unknown = data?.course?.status;

      setEditor((prev) => ({ ...prev, open: false }));
      if (payload.status && typeof savedStatus === 'string' && savedStatus !== payload.status) {
        const label = STATUS_LABEL[savedStatus as CourseStatus] ?? savedStatus;
        setFlash({ tone: 'warning', text: `Saved. The status stayed “${label}”.` });
      } else if (!courseId) {
        setFlash({
          tone: 'success',
          text:
            payload.status === 'pending'
              ? 'Course created and sent for review.'
              : 'Draft saved. Submit it for review when it’s ready.',
        });
      } else {
        setFlash({
          tone: 'success',
          text: payload.status === 'pending' ? 'Changes saved. The course is in the review queue.' : 'Changes saved.',
        });
      }

      if (!courseId) {
        // Make sure the new course is visible at the top of the list.
        setFilter('all');
        setQuery('');
        setPage(1);
      }
      await load({ silent: true });
    },
    [load],
  );

  const deleteCourse = useCallback(
    async (course: InstructorCourse) => {
      const res = await authFetch(`${API}?id=${encodeURIComponent(course._id)}`, { method: 'DELETE' }).catch(() => {
        throw new Error('Network error. Check your connection and try again.');
      });
      if (res.status === 401) throw new Error('Your session has expired. Sign in again, then retry.');
      if (!res.ok) throw new Error(await readError(res, 'Could not delete the course.'));
      setDeletion((prev) => ({ ...prev, open: false }));
      setCourses((prev) => prev.filter((c) => c._id !== course._id));
      setFlash({ tone: 'success', text: `“${course.title}” was deleted.` });
      void load({ silent: true });
    },
    [load],
  );

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: courses.length, draft: 0, pending: 0, approved: 0, rejected: 0, reported: 0 };
    for (const course of courses) c[course.status] += 1;
    return c;
  }, [courses]);

  const totalStudents = useMemo(() => courses.reduce((sum, c) => sum + c.studentsEnrolled, 0), [courses]);

  const tabs: SegmentedItem<Filter>[] = (['all', 'draft', 'pending', 'approved', 'rejected', 'reported'] as Filter[])
    .filter((value) => value !== 'reported' || counts.reported > 0 || filter === 'reported')
    .map((value) => ({ value, label: FILTER_LABEL[value], count: counts[value] }));

  const needle = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      courses.filter(
        (c) =>
          (filter === 'all' || c.status === filter) &&
          (!needle ||
            c.title.toLowerCase().includes(needle) ||
            c.description.toLowerCase().includes(needle) ||
            c.category.toLowerCase().includes(needle)),
      ),
    [courses, filter, needle],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);

  const clearFilters = () => {
    setFilter('all');
    setQuery('');
    setPage(1);
  };

  const newCourseButton = (
    <Button variant="accent" onClick={openCreate} leading={<PlusIcon className="h-4 w-4" strokeWidth={1.8} />}>
      New course
    </Button>
  );

  let content: ReactNode;
  if (loading && courses.length === 0) {
    content = <ListSkeleton />;
  } else if (courses.length === 0) {
    content = loadError ? null : (
      <EmptyState
        icon={BookOpenIcon}
        title="Your first course starts here"
        description="Create a draft, add materials and a quiz, then submit it for review when it’s ready."
        action={newCourseButton}
      />
    );
  } else if (filtered.length === 0) {
    content = (
      <EmptyState
        compact
        icon={MagnifyingGlassIcon}
        title="Nothing matches"
        description={
          needle
            ? `No ${filter === 'all' ? '' : `${FILTER_LABEL[filter].toLowerCase()} `}courses match “${query.trim()}”.`
            : `You have no courses in “${FILTER_LABEL[filter]}”.`
        }
        action={
          <Button variant="outline" onClick={clearFilters}>
            Show all courses
          </Button>
        }
      />
    );
  } else {
    content =
      view === 'list' ? (
        <CourseRows courses={visible} startIndex={start} onEdit={openEdit} onDelete={askDelete} />
      ) : (
        <CourseGrid courses={visible} startIndex={start} onEdit={openEdit} onDelete={askDelete} />
      );
  }

  return (
    <div className="space-y-8 lg:space-y-10">
      <PageHeader
        eyebrow="Instructor studio"
        title={
          <>
            My <em>courses</em>
          </>
        }
        description="Draft a course, add materials and a quiz, then submit it for review. Approved courses appear in the catalog."
        actions={newCourseButton}
      />

      {loadError && (
        <Notice tone="danger" title="We couldn’t load your courses">
          <p>{loadError.message}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void load()}
              leading={<ArrowPathIcon className="h-4 w-4" strokeWidth={1.7} />}
            >
              Try again
            </Button>
            {loadError.signIn && (
              // The stored token is rejected by the API; clear it first, or the sign-in
              // page would treat the user as signed in and send them straight back here.
              <Button size="sm" onClick={() => logout(SIGN_IN)}>
                Sign in
              </Button>
            )}
          </div>
        </Notice>
      )}

      {courses.length > 0 && (
        <StatStrip
          items={[
            { label: 'Courses', value: counts.all.toLocaleString(), hint: plural(counts.draft, 'draft'), icon: BookOpenIcon },
            { label: 'Published', value: counts.approved.toLocaleString(), hint: 'Live in the catalog', icon: CheckCircleIcon },
            { label: 'In review', value: counts.pending.toLocaleString(), hint: 'Waiting for an admin', icon: ClockIcon },
            {
              label: 'Students',
              value: totalStudents.toLocaleString(),
              hint: 'Enrolled across your courses',
              icon: UsersIcon,
            },
          ]}
        />
      )}

      <section aria-label="Your courses" className="space-y-4">
        {courses.length > 0 && (
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <SegmentedTabs
              items={tabs}
              value={filter}
              onChange={(value) => {
                setFilter(value);
                setPage(1);
              }}
              ariaLabel="Filter by status"
              className="self-start"
            />
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1 xl:w-72 xl:flex-none">
                <Input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  leading={<MagnifyingGlassIcon />}
                  placeholder="Search title, description or category"
                  aria-label="Search your courses"
                />
              </div>
              <SegmentedTabs
                size="sm"
                value={view}
                onChange={setView}
                ariaLabel="Layout"
                items={[
                  {
                    value: 'list',
                    label: (
                      <>
                        <ListBulletIcon className="h-4 w-4" strokeWidth={1.7} />
                        <span className="sr-only">List view</span>
                      </>
                    ),
                  },
                  {
                    value: 'grid',
                    label: (
                      <>
                        <Squares2X2Icon className="h-4 w-4" strokeWidth={1.7} />
                        <span className="sr-only">Grid view</span>
                      </>
                    ),
                  },
                ]}
              />
            </div>
          </div>
        )}

        {content}

        <Pagination
          page={currentPage}
          totalPages={totalPages}
          total={filtered.length}
          pageSize={PAGE_SIZE}
          onChange={(next) => {
            setPage(next);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      </section>

      <CourseEditor
        key={`editor-${editor.key}`}
        open={editor.open}
        course={editor.course}
        onClose={closeEditor}
        onSave={saveCourse}
      />
      <DeleteCourseModal
        key={`delete-${deletion.key}`}
        open={deletion.open}
        course={deletion.course}
        onClose={closeDelete}
        onConfirm={deleteCourse}
      />

      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-24 z-[80] flex justify-center sm:inset-x-auto sm:right-6 sm:justify-end"
      >
        {flash && (
          <Notice
            tone={flash.tone}
            onDismiss={() => setFlash(null)}
            className="pointer-events-auto w-full max-w-sm animate-fade-up shadow-[0_18px_50px_-20px_rgb(20_42_79/0.45)] sm:w-96"
          >
            {flash.text}
          </Notice>
        )}
      </div>
    </div>
  );
}
