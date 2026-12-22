'use client';

import { useMemo } from 'react';
import {
  AcademicCapIcon,
  ArrowRightIcon,
  BookOpenIcon,
  ChartBarIcon,
  CheckBadgeIcon,
  MagnifyingGlassIcon,
  PlayCircleIcon,
} from '@heroicons/react/24/outline';
import DashboardShell from '@/app/components/DashboardShell';
import { studentNav } from '@/app/components/dashboard-nav';
import { CourseCard } from '@/app/components/CourseCard';
import {
  ButtonLink,
  DisplayHeading,
  EmptyState,
  Eyebrow,
  PageHeader,
  Reveal,
  RevealGroup,
  RevealItem,
  StatStrip,
  type StatItem,
} from '@/app/components/ui';
import { ActivityPanel } from './_components/ActivityPanel';
import { ContinuePanel } from './_components/ContinuePanel';
import { CourseCardFooter, courseMeta, toCardData } from './_components/course';
import { firstName, greeting, plural, todayLabel } from './_components/format';
import { LoadError, OverviewSkeleton } from './_components/states';
import type { StudentData } from './_components/types';
import { useStudentData } from './_components/useStudentData';

const OVERVIEW_COURSE_LIMIT = 6;

export default function StudentDashboard() {
  const { user, data, error, loading, reload } = useStudentData();

  return (
    <DashboardShell role="student" nav={studentNav} userName={user?.name}>
      {loading && !data ? (
        <OverviewSkeleton />
      ) : error && !data ? (
        <div className="space-y-8">
          <PageHeader eyebrow="Overview" title="Your dashboard" />
          <LoadError message={error} onRetry={reload} />
        </div>
      ) : data ? (
        <Overview data={data} name={user?.name} />
      ) : null}
    </DashboardShell>
  );
}

function Overview({ data, name }: { data: StudentData; name?: string }) {
  const { enrolledCourses: courses, stats, recentActivity } = data;
  const first = firstName(name);

  const current = useMemo(
    // Courses arrive sorted by last activity, newest first.
    () => courses.find((c) => !c.completed && c.available) ?? null,
    [courses],
  );
  const availableIds = useMemo(
    () => new Set(courses.filter((c) => c.available).map((c) => c._id)),
    [courses],
  );
  const totalLessons = courses.reduce((sum, c) => sum + c.totalLessons, 0);

  const header = (
    <PageHeader
      eyebrow={
        <>
          Overview <span aria-hidden>·</span> {todayLabel()}
        </>
      }
      title={
        first ? (
          <>
            {greeting()}, <em>{first}</em>
          </>
        ) : (
          <>
            {greeting()}, <em>learner</em>
          </>
        )
      }
      description={summary(data)}
      actions={
        <ButtonLink
          href="/courses"
          variant="outline"
          leading={<MagnifyingGlassIcon className="h-4 w-4" strokeWidth={1.8} />}
        >
          Browse courses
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
              Your shelf is <em>empty</em>
            </>
          }
          description="Enroll in a course and it will show up here with your progress, your next lesson and, once you finish, your certificate."
          action={
            <ButtonLink
              href="/courses"
              variant="accent"
              leading={<MagnifyingGlassIcon className="h-4 w-4" strokeWidth={1.8} />}
            >
              Browse courses
            </ButtonLink>
          }
        />
      </div>
    );
  }

  const statItems: StatItem[] = [
    {
      label: 'Enrolled',
      value: stats.totalCourses,
      icon: BookOpenIcon,
      hint: totalLessons > 0 ? `${plural(totalLessons, 'lesson')} in total` : undefined,
    },
    {
      label: 'In progress',
      value: stats.inProgressCourses,
      icon: PlayCircleIcon,
      hint: stats.notStartedCourses > 0 ? `${stats.notStartedCourses} not started yet` : undefined,
    },
    {
      label: 'Completed',
      value: stats.completedCourses,
      icon: CheckBadgeIcon,
      hint: stats.completedCourses > 0 ? 'Certificates on each course page' : 'None yet',
    },
    {
      label: 'Avg. progress',
      value: `${stats.averageProgress}%`,
      icon: ChartBarIcon,
      hint: `${plural(stats.lessonsCompleted, 'lesson')} finished`,
    },
  ];

  return (
    <div className="space-y-8 lg:space-y-10">
      {header}

      <StatStrip items={statItems} />

      <div className="grid gap-6 xl:grid-cols-12 xl:items-start">
        <div className="xl:col-span-7">
          <ContinuePanel
            course={current}
            completedCount={stats.completedCourses}
            unfinishedCount={stats.inProgressCourses}
          />
        </div>
        <div className="xl:col-span-5">
          <ActivityPanel items={recentActivity.slice(0, 6)} availableCourseIds={availableIds} />
        </div>
      </div>

      <Reveal as="section" aria-labelledby="student-courses-title">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Eyebrow index={1}>Your courses</Eyebrow>
            <DisplayHeading as="h2" size="md" className="mt-3 text-ink">
              <span id="student-courses-title">
                Recently <em>active</em>
              </span>
            </DisplayHeading>
          </div>
          <ButtonLink
            href="/dashboard/student/mycourses"
            variant="ghost"
            size="sm"
            trailing={<ArrowRightIcon className="h-3.5 w-3.5" strokeWidth={1.8} />}
          >
            {courses.length > OVERVIEW_COURSE_LIMIT ? `View all ${courses.length}` : 'View all'}
          </ButtonLink>
        </div>

        <RevealGroup className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {courses.slice(0, OVERVIEW_COURSE_LIMIT).map((course, i) => (
            <RevealItem key={course._id} className="h-full">
              <CourseCard
                course={toCardData(course)}
                index={i + 1}
                progress={course.progress}
                meta={courseMeta(course)}
                footer={<CourseCardFooter course={course} />}
                priority={i < 3}
                className={course.available ? undefined : 'opacity-75'}
              />
            </RevealItem>
          ))}
        </RevealGroup>
      </Reveal>
    </div>
  );
}

function summary({ stats }: StudentData) {
  const { totalCourses, inProgressCourses, completedCourses } = stats;
  if (totalCourses === 0) return 'Your courses, progress and certificates will live here.';
  if (inProgressCourses === 0) {
    const finished =
      completedCourses === 1 ? 'the course you enrolled in' : `all ${completedCourses} courses you enrolled in`;
    return `You've finished ${finished}. Time to pick the next one?`;
  }
  const finished = completedCourses > 0 ? ` and ${completedCourses} finished` : '';
  return `You have ${plural(inProgressCourses, 'course')} on the go${finished}. Pick up where you left off.`;
}
