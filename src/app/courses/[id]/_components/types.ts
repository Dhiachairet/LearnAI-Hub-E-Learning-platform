import type { CertificateData } from '@/app/components/Certificate';

export type MaterialType = 'pdf' | 'image' | 'youtube';

export interface CourseMaterial {
  _id: string;
  type: MaterialType;
  title: string;
  description?: string;
  /** Only present for enrolled students, the owner and admins. */
  url?: string;
}

/** Quiz questions as the public API returns them — never with the answer. */
export interface QuizQuestion {
  _id: string;
  question: string;
  options: string[];
}

export interface CourseDetail {
  _id: string;
  title: string;
  description: string;
  category: string;
  level: string;
  status?: string;
  thumbnail?: string | null;
  instructor: { _id: string; name: string } | null;
  materials: CourseMaterial[];
  quizzes: QuizQuestion[];
  quizCount: number;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface CourseAccess {
  enrolled: boolean;
  owner: boolean;
  admin: boolean;
}

export interface Enrollment {
  _id: string;
  course: string;
  enrolledAt?: string | null;
  progress: number;
  completed: boolean;
  completedAt?: string | null;
  completedMaterials: { materialId: string; completedAt?: string | null }[];
  quizPassed: boolean;
  quizScore: number;
}

export interface QuizAttemptSummary {
  _id: string;
  score: number;
  totalQuestions: number;
  passed: boolean;
  percentage: number;
  passingScore?: number;
  completedAt?: string | null;
}

export interface QuizResultItem {
  questionIndex: number;
  selectedAnswer: number;
  correctAnswer: number;
  isCorrect: boolean;
}

export interface QuizSubmission {
  attempt: QuizAttemptSummary;
  results: QuizResultItem[];
  enrollment: Enrollment;
  certificate: CertificateData | null;
}

export type { CertificateData };
