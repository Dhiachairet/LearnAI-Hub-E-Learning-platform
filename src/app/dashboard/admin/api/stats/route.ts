import { NextResponse } from 'next/server';
import connectDB from '@/app/lib/db';
import { requireAdmin } from '../_lib/guard';
import User from '@/app/model/User';
import Course from '@/app/model/Course';
import Enrollment from '@/app/model/Enrollment';
import Certificate from '@/app/model/Certificate';
import { dbError } from '../_lib/respond';

export const dynamic = 'force-dynamic';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

type Ref = { _id: unknown; name?: string; title?: string } | null | undefined;

type AdminActivity = {
  id: string;
  type: 'user' | 'course' | 'enrollment' | 'completion';
  /** Who did it */
  user: string;
  /** What happened, e.g. "enrolled in" */
  action: string;
  /** What it happened to (course title, role…) */
  target?: string;
  time: string;
};

const iso = (value: unknown) => {
  const date = value instanceof Date ? value : new Date(String(value ?? ''));
  return Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString();
};

const article = (role: string) => (role === 'admin' || role === 'instructor' ? 'an' : 'a');

// GET — real platform numbers for the admin overview. Nothing is estimated.
export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    await connectDB();
    const weekAgo = new Date(Date.now() - WEEK_MS);
    // Enrolments whose course or student was deleted are ignored everywhere.
    const [courseIds, userIds] = await Promise.all([Course.distinct('_id'), User.distinct('_id')]);
    const liveEnrollment = { course: { $in: courseIds }, student: { $in: userIds } };

    const [
      roleRows,
      newUsersThisWeek,
      statusRows,
      totalEnrollments,
      completedEnrollments,
      enrollmentsThisWeek,
      certificatesIssued,
      pendingCourses,
      recentUsers,
      recentCourses,
      recentEnrollments,
      recentCompletions,
    ] = await Promise.all([
      User.aggregate<{ _id: string | null; count: number }>([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      User.countDocuments({ createdAt: { $gte: weekAgo } }),
      Course.aggregate<{ _id: string | null; count: number }>([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Enrollment.countDocuments(liveEnrollment),
      Enrollment.countDocuments({ ...liveEnrollment, completed: true }),
      Enrollment.countDocuments({ ...liveEnrollment, enrolledAt: { $gte: weekAgo } }),
      Certificate.countDocuments(),
      Course.find({ status: 'pending' })
        .select('title category level thumbnail instructor materials quizzes createdAt updatedAt')
        .populate('instructor', 'name')
        .sort({ updatedAt: -1 })
        .limit(6)
        .lean<
          Array<{
            _id: unknown;
            title: string;
            category?: string;
            level?: string;
            thumbnail?: string;
            instructor: Ref;
            materials?: unknown[];
            quizzes?: unknown[];
            createdAt?: Date;
            updatedAt?: Date;
          }>
        >(),
      User.find()
        .select('name email role createdAt')
        .sort({ createdAt: -1 })
        .limit(6)
        .lean<Array<{ _id: unknown; name?: string; email?: string; role?: string; createdAt?: Date }>>(),
      Course.find()
        .select('title instructor status createdAt')
        .populate('instructor', 'name')
        .sort({ createdAt: -1 })
        .limit(6)
        .lean<Array<{ _id: unknown; title: string; instructor: Ref; status?: string; createdAt?: Date }>>(),
      Enrollment.find(liveEnrollment)
        .select('student course enrolledAt')
        .populate('student', 'name')
        .populate('course', 'title')
        .sort({ enrolledAt: -1 })
        .limit(6)
        .lean<Array<{ _id: unknown; student: Ref; course: Ref; enrolledAt?: Date }>>(),
      Enrollment.find({ ...liveEnrollment, completed: true, completedAt: { $exists: true } })
        .select('student course completedAt')
        .populate('student', 'name')
        .populate('course', 'title')
        .sort({ completedAt: -1 })
        .limit(6)
        .lean<Array<{ _id: unknown; student: Ref; course: Ref; completedAt?: Date }>>(),
    ]);

    const roles = { student: 0, instructor: 0, admin: 0, unassigned: 0 };
    for (const row of roleRows) {
      if (row._id === 'student' || row._id === 'instructor' || row._id === 'admin') roles[row._id] += row.count;
      else roles.unassigned += row.count;
    }
    const totalUsers = roles.student + roles.instructor + roles.admin + roles.unassigned;

    const courses = { draft: 0, pending: 0, approved: 0, rejected: 0, reported: 0 };
    for (const row of statusRows) {
      if (row._id && row._id in courses) courses[row._id as keyof typeof courses] += row.count;
    }
    const totalCourses = statusRows.reduce((sum, row) => sum + row.count, 0);

    const activities: AdminActivity[] = [];

    for (const user of recentUsers) {
      const role = user.role || '';
      activities.push({
        id: `user-${String(user._id)}`,
        type: 'user',
        user: user.name || user.email || 'Someone',
        action: role ? `joined as ${article(role)}` : 'signed up',
        target: role || undefined,
        time: iso(user.createdAt),
      });
    }

    for (const course of recentCourses) {
      activities.push({
        id: `course-${String(course._id)}`,
        type: 'course',
        user: course.instructor?.name || 'An instructor',
        action: 'created',
        target: course.title,
        time: iso(course.createdAt),
      });
    }

    for (const enrollment of recentEnrollments) {
      if (!enrollment.course) continue; // course was deleted
      activities.push({
        id: `enrol-${String(enrollment._id)}`,
        type: 'enrollment',
        user: enrollment.student?.name || 'A student',
        action: 'enrolled in',
        target: enrollment.course.title,
        time: iso(enrollment.enrolledAt),
      });
    }

    for (const enrollment of recentCompletions) {
      if (!enrollment.course) continue;
      activities.push({
        id: `done-${String(enrollment._id)}`,
        type: 'completion',
        user: enrollment.student?.name || 'A student',
        action: 'completed',
        target: enrollment.course.title,
        time: iso(enrollment.completedAt),
      });
    }

    activities.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());

    return NextResponse.json({
      success: true,
      totalUsers,
      totalCourses,
      totalInstructors: roles.instructor,
      pendingApprovals: courses.pending,
      users: { ...roles, total: totalUsers, newThisWeek: newUsersThisWeek },
      courses: { ...courses, total: totalCourses },
      enrollments: {
        total: totalEnrollments,
        completed: completedEnrollments,
        thisWeek: enrollmentsThisWeek,
      },
      certificatesIssued,
      pendingCourses: pendingCourses.map((course) => ({
        _id: String(course._id),
        title: course.title,
        category: course.category ?? '',
        level: course.level ?? '',
        thumbnail: course.thumbnail ?? '',
        instructor: course.instructor ? { _id: String(course.instructor._id), name: course.instructor.name ?? '' } : null,
        materialsCount: course.materials?.length ?? 0,
        quizCount: course.quizzes?.length ?? 0,
        submittedAt: iso(course.updatedAt ?? course.createdAt),
      })),
      recentActivities: activities.slice(0, 8),
    });
  } catch (error) {
    return dbError(error, 'Could not load dashboard numbers', 'Admin stats GET');
  }
}
