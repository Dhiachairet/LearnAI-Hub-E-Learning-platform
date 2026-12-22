import {
  AcademicCapIcon,
  BookOpenIcon,
  RectangleStackIcon,
  Squares2X2Icon,
  UsersIcon,
} from '@heroicons/react/24/outline';
import type { DashboardNavItem } from './DashboardShell';

// One source of truth for each role's sidebar, shared by every page in that area.

export const studentNav: DashboardNavItem[] = [
  { label: 'Overview', href: '/dashboard/student', icon: Squares2X2Icon },
  { label: 'My courses', href: '/dashboard/student/mycourses', icon: AcademicCapIcon },
];

export const instructorNav: DashboardNavItem[] = [
  { label: 'Overview', href: '/dashboard/instructor', icon: Squares2X2Icon },
  { label: 'My courses', href: '/dashboard/instructor/courses', icon: BookOpenIcon },
];

/** Pass the pending-approval count to show it as a badge on "Courses". */
export function adminNav(pendingCount?: number): DashboardNavItem[] {
  return [
    { label: 'Overview', href: '/dashboard/admin', icon: Squares2X2Icon },
    {
      label: 'Courses',
      href: '/dashboard/admin/courses',
      icon: RectangleStackIcon,
      badge: pendingCount && pendingCount > 0 ? pendingCount : undefined,
    },
    { label: 'Users', href: '/dashboard/admin/users', icon: UsersIcon },
  ];
}
