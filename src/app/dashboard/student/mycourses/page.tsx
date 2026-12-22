'use client';

import { useMemo, useState } from 'react';
import {
  AcademicCapIcon,
  CheckBadgeIcon,
  ListBulletIcon,
  MagnifyingGlassIcon,
  Squares2X2Icon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import DashboardShell from '@/app/components/DashboardShell';
import { studentNav } from '@/app/components/dashboard-nav';
import { CourseCard } from '@/app/components/CourseCard';
import {
  Button,
  ButtonLink,
  EmptyState,
  Input,
  PageHeader,
  SegmentedTabs,
  Select,
  type SegmentedItem,
} from '@/app/components/ui';
import { CourseCardFooter, courseMeta, toCardData } from '../_components/course';
import { CourseRow } from '../_components/CourseRow';
import { plural } from '../_components/format';
import { CoursesSkeleton, LoadError } from '../_components/states';
import type { EnrolledCourse } from '../_components/types';
import { useStudentData } from '../_components/useStudentData';

type StatusTab = 'all' | 'active' | 'completed';
type Layout = 'grid' | 'list';

const LEVELS = ['beginner', 'intermediate', 'advanced'] as const;

const browseLink = (
  <ButtonLink
    href="/courses"
    variant="accent"
    leading={<MagnifyingGlassIcon className="h-4 w-4" strokeWidth={1.8} />}
  >
    Browse courses
  </ButtonLink>
);

export default function StudentCourses() {
  const { user, data, error, loading, reload } = useStudentData();

  return (
    <DashboardShell role="student" nav={studentNav} userName={user?.name}>
      {loading && !data ? (
        <CoursesSkeleton />
      ) : error && !data ? (
        <div className="space-y-8">
          <PageHeader eyebrow="Library" title={<>My <em>courses</em></>} />
          <LoadError message={error} onRetry={reload} />
        </div>
      ) : data ? (
        <CourseLibrary courses={data.enrolledCourses} />
      ) : null}
    </DashboardShell>
  );
}

function CourseLibrary({ courses }: { courses: EnrolledCourse[] }) {
  const [tab, setTab] = useState<StatusTab>('all');
  const [layout, setLayout] = useState<Layout>('grid');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [level, setLevel] = useState('all');

  const categories = useMemo(
    () => Array.from(new Set(courses.map((c) => c.category).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    [courses],
  );

  // Search + dropdown filters first, so the tab counts reflect them.
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return courses.filter((c) => {
      const matchesQuery =
        !q || [c.title, c.description, c.category, c.instructor.name].some((v) => v.toLowerCase().includes(q));
      const matchesCategory = category === 'all' || c.category === category;
      const matchesLevel = level === 'all' || c.level.toLowerCase() === level;
      return matchesQuery && matchesCategory && matchesLevel;
    });
  }, [courses, query, category, level]);

  const counts = {
    all: filtered.length,
    active: filtered.filter((c) => !c.completed).length,
    completed: filtered.filter((c) => c.completed).length,
  };
  const visible = filtered.filter((c) => (tab === 'all' ? true : tab === 'completed' ? c.completed : !c.completed));
  const filtersActive = query.trim() !== '' || category !== 'all' || level !== 'all';
  const completedTotal = courses.filter((c) => c.completed).length;

  const clearFilters = () => {
    setQuery('');
    setCategory('all');
    setLevel('all');
  };

  const tabs: SegmentedItem<StatusTab>[] = [
    { value: 'all', label: 'All', count: counts.all },
    { value: 'active', label: 'In progress', count: counts.active },
    { value: 'completed', label: 'Completed', count: counts.completed },
  ];

  const layouts: SegmentedItem<Layout>[] = [
    {
      value: 'grid',
      label: (
        <>
          <Squares2X2Icon className="h-4 w-4" strokeWidth={1.7} />
          <span className="sr-only">Grid</span>
        </>
      ),
    },
    {
      value: 'list',
      label: (
        <>
          <ListBulletIcon className="h-4 w-4" strokeWidth={1.7} />
          <span className="sr-only">List</span>
        </>
      ),
    },
  ];

  const header = (
    <PageHeader
      eyebrow="Library"
      title={
        <>
          My <em>courses</em>
        </>
      }
      description={
        courses.length > 0
          ? `${plural(courses.length, 'course')} enrolled · ${completedTotal} completed. Everything you're learning, with your progress.`
          : 'Everything you enroll in shows up here, with your progress.'
      }
      actions={
        <ButtonLink
          href="/courses"
          variant="outline"
          leading={<MagnifyingGlassIcon className="h-4 w-4" strokeWidth={1.8} />}
        >
          Browse more courses
        </ButtonLink>
      }
    />
  );

  if (courses.length === 0) {
    return (
      <div className="space-y-8">
        {header}
        <EmptyState
          icon={AcademicCapIcon}
          title={
            <>
              No courses <em>yet</em>
            </>
          }
          description="You haven't enrolled in anything so far. Pick a course from the catalog and it will appear here with your progress."
          action={browseLink}
        />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {header}

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedTabs items={tabs} value={tab} onChange={setTab} ariaLabel="Filter by status" />
          <SegmentedTabs items={layouts} value={layout} onChange={setLayout} size="sm" ariaLabel="Layout" className="ml-auto" />
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="md:flex-1">
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title, topic or instructor"
              aria-label="Search your courses"
              leading={<MagnifyingGlassIcon strokeWidth={1.7} />}
            />
          </div>
          <div className="grid grid-cols-2 gap-3 md:flex">
            <div className="md:w-48">
              <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
                <option value="all">All categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </Select>
            </div>
            <div className="md:w-44">
              <Select value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Level">
                <option value="all">All levels</option>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l.charAt(0).toUpperCase() + l.slice(1)}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          {filtersActive && (
            <Button
              variant="ghost"
              onClick={clearFilters}
              leading={<XMarkIcon className="h-4 w-4" strokeWidth={1.8} />}
              className="self-start md:self-auto"
            >
              Clear filters
            </Button>
          )}
        </div>

        <p className="eyebrow text-muted" aria-live="polite">
          Showing {visible.length} of {plural(courses.length, 'course')}
        </p>
      </div>

      {visible.length === 0 ? (
        <NoResults
          tab={tab}
          filtersActive={filtersActive}
          onClear={clearFilters}
          onShowActive={() => setTab('active')}
        />
      ) : layout === 'grid' ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((course, i) => (
            <CourseCard
              key={course._id}
              course={toCardData(course)}
              index={i + 1}
              progress={course.progress}
              meta={courseMeta(course)}
              footer={<CourseCardFooter course={course} />}
              priority={i < 3}
              className={course.available ? undefined : 'opacity-75'}
            />
          ))}
        </div>
      ) : (
        <ol className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
          {visible.map((course, i) => (
            <CourseRow key={course._id} course={course} index={i + 1} />
          ))}
        </ol>
      )}
    </div>
  );
}

function NoResults({
  tab,
  filtersActive,
  onClear,
  onShowActive,
}: {
  tab: StatusTab;
  filtersActive: boolean;
  onClear: () => void;
  onShowActive: () => void;
}) {
  if (filtersActive) {
    return (
      <EmptyState
        compact
        icon={MagnifyingGlassIcon}
        title={
          <>
            Nothing <em>matches</em>
          </>
        }
        description="No enrolled course fits this search and these filters. Try other words or clear the filters."
        action={
          <Button variant="outline" onClick={onClear} leading={<XMarkIcon className="h-4 w-4" strokeWidth={1.8} />}>
            Clear filters
          </Button>
        }
      />
    );
  }

  if (tab === 'completed') {
    return (
      <EmptyState
        compact
        icon={CheckBadgeIcon}
        title={
          <>
            No certificates <em>yet</em>
          </>
        }
        description="Finish every lesson, and pass the quiz if the course has one, to complete a course and earn its certificate."
        action={
          <Button variant="outline" onClick={onShowActive}>
            Show courses in progress
          </Button>
        }
      />
    );
  }

  return (
    <EmptyState
      compact
      icon={AcademicCapIcon}
      title={
        <>
          All caught <em>up</em>
        </>
      }
      description="You've finished every course you enrolled in. Your certificates are under Completed."
      action={browseLink}
    />
  );
}
