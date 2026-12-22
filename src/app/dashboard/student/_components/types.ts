// Response shape of GET /dashboard/student/api/courses.

export interface EnrolledCourse {
  _id: string;
  enrollmentId: string;
  title: string;
  description: string;
  category: string;
  level: string;
  thumbnail: string | null;
  /** False when the course is no longer published (students can't open it). */
  available: boolean;
  /** 0–100; always 100 once the course is completed */
  progress: number;
  completed: boolean;
  completedAt: string | null;
  enrolledAt: string | null;
  lastAccessed: string | null;
  instructor: { name: string };
  totalLessons: number;
  completedLessons: number;
  /** Title of the first unfinished lesson */
  nextLesson: string | null;
}

export interface StudentStats {
  totalCourses: number;
  /** Every course that isn't completed yet (including ones not started) */
  inProgressCourses: number;
  notStartedCourses: number;
  completedCourses: number;
  averageProgress: number;
  lessonsCompleted: number;
}

export interface RecentActivity {
  _id: string;
  courseId: string;
  courseTitle: string;
  action: 'enrolled' | 'started' | 'completed';
  lessonTitle?: string;
  text: string;
  timestamp: string;
}

export interface StudentData {
  enrolledCourses: EnrolledCourse[];
  stats: StudentStats;
  recentActivity: RecentActivity[];
}
