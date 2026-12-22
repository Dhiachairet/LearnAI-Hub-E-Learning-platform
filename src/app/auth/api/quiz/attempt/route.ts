import { NextResponse } from 'next/server';
import { isValidObjectId, type Types } from 'mongoose';
import connectDB from '@/app/lib/db';
import { requireAuth } from '@/app/lib/auth';
import {
  applyProgress,
  createCertificate,
  materialProgress,
  passMark,
  serializeEnrollment,
  type CertificateDTO,
  type EnrollmentDoc,
} from '@/app/lib/certificates';
import Course from '@/app/model/Course';
import Enrollment from '@/app/model/Enrollment';
import QuizAttempt from '@/app/model/QuizAttempt';

function fail(status: number, message: string) {
  return NextResponse.json({ success: false, error: message, message }, { status });
}

interface GradableCourse {
  _id: Types.ObjectId;
  materials?: { _id: Types.ObjectId }[];
  quizzes?: { _id: Types.ObjectId; options: string[]; correctAnswer: number }[];
}

/**
 * Grades a quiz on the server. Body: `{ courseId, answers: number[] }` with one
 * 0-based option index per question. A pass completes the enrollment and
 * issues the certificate; a later failed attempt never undoes a pass.
 */
export async function POST(request: Request) {
  const auth = requireAuth(request, ['student']);
  if (auth.error) return auth.error;
  const studentId = auth.user.id;
  if (!isValidObjectId(studentId)) return fail(401, 'Authentication required');

  const body = await request.json().catch(() => null);
  const courseId = body?.courseId;
  const answers: unknown = body?.answers;
  if (typeof courseId !== 'string' || !isValidObjectId(courseId)) return fail(400, 'A valid course id is required');
  if (!Array.isArray(answers)) return fail(400, 'Answers must be a list of option numbers');

  try {
    await connectDB();

    const course = await Course.findById(courseId)
      .select('materials._id quizzes._id quizzes.options quizzes.correctAnswer')
      .lean<GradableCourse | null>();
    if (!course) return fail(404, 'Course not found');

    const questions = course.quizzes ?? [];
    if (questions.length === 0) return fail(400, 'This course has no quiz');

    const enrollment = (await Enrollment.findOne({ course: courseId, student: studentId })) as EnrollmentDoc | null;
    if (!enrollment) return fail(403, 'Enroll in this course before taking the quiz');

    if (!enrollment.completed && !materialProgress(course, enrollment.completedMaterials).allDone) {
      return fail(400, 'Finish every lesson before taking the quiz');
    }

    if (answers.length !== questions.length) return fail(400, 'Answer every question before submitting');
    const invalid = answers.some(
      (answer, i) =>
        typeof answer !== 'number' || !Number.isInteger(answer) || answer < 0 || answer >= (questions[i].options?.length ?? 0),
    );
    if (invalid) return fail(400, 'One of the answers is not a valid option');

    const chosen = answers as number[];
    const results = questions.map((question, i) => ({
      questionIndex: i,
      selectedAnswer: chosen[i],
      correctAnswer: question.correctAnswer,
      isCorrect: chosen[i] === question.correctAnswer,
    }));
    const totalQuestions = questions.length;
    const score = results.filter((r) => r.isCorrect).length;
    const passingScore = passMark(totalQuestions);
    const passed = score >= passingScore;
    const completedAt = new Date();

    const attempt = await QuizAttempt.create({
      studentId,
      courseId,
      answers: results.map(({ questionIndex, selectedAnswer, isCorrect }) => ({ questionIndex, selectedAnswer, isCorrect })),
      score,
      totalQuestions,
      passed,
      completedAt,
    });

    if (passed) {
      enrollment.quizScore = enrollment.quizPassed ? Math.max(enrollment.quizScore ?? 0, score) : score;
      enrollment.quizPassed = true;
      if (!enrollment.completed) {
        enrollment.completed = true;
        enrollment.completedAt = completedAt;
      }
    } else if (!enrollment.quizPassed) {
      enrollment.quizScore = score;
    }
    applyProgress(enrollment, course);
    enrollment.lastAccessed = completedAt;
    await enrollment.save();

    let certificate: CertificateDTO | null = null;
    if (enrollment.completed && enrollment.quizPassed) {
      certificate = await createCertificate(enrollment).catch((error) => {
        console.error('Certificate creation failed:', error instanceof Error ? error.message : error);
        return null;
      });
    }

    return NextResponse.json({
      success: true,
      message: passed ? 'Quiz passed' : 'Quiz submitted',
      attempt: {
        _id: String(attempt._id),
        score,
        totalQuestions,
        passed,
        passingScore,
        percentage: Math.round((score / totalQuestions) * 100),
        completedAt,
      },
      results,
      enrollment: serializeEnrollment(enrollment),
      certificate,
    });
  } catch (error) {
    console.error('Quiz submission error:', error instanceof Error ? error.message : error);
    return fail(500, 'Failed to submit quiz');
  }
}
