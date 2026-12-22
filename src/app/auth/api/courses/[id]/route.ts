import { NextResponse } from 'next/server';
import { isValidObjectId, type Types } from 'mongoose';
import connectDB from '@/app/lib/db';
import { getAuthUser } from '@/app/lib/auth';
import Course from '@/app/model/Course';
import Enrollment from '@/app/model/Enrollment';
import User from '@/app/model/User';

export const dynamic = 'force-dynamic';

interface DetailCourse {
  _id: Types.ObjectId;
  title: string;
  description: string;
  category: string;
  level: string;
  status: string;
  thumbnail?: string;
  instructor?: Types.ObjectId | null;
  materials?: { _id: Types.ObjectId; type: string; title: string; description?: string; url?: string }[];
  quizzes?: { _id: Types.ObjectId; question: string; options: string[] }[];
  createdAt?: Date;
  updatedAt?: Date;
}

function notFound() {
  return NextResponse.json(
    { success: false, error: 'Course not found', message: 'Course not found' },
    { status: 404 },
  );
}

/**
 * Course page data. The Bearer token is optional: it unlocks material URLs for
 * enrolled students, the owning instructor and admins, and lets owners/admins
 * see courses that aren't approved yet. Quiz answers are never included.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isValidObjectId(id)) return notFound();

  try {
    await connectDB();

    const course = await Course.findById(id)
      .select(
        'title description category level status thumbnail instructor materials ' +
          'quizzes._id quizzes.question quizzes.options createdAt updatedAt',
      )
      .lean<DetailCourse | null>();
    if (!course) return notFound();

    const viewer = getAuthUser(request);
    const user = viewer && !viewer.needsRoleSelection && isValidObjectId(viewer.id) ? viewer : null;
    const instructorId = course.instructor ? String(course.instructor) : null;
    const owner = Boolean(user && instructorId && user.id === instructorId);
    const admin = user?.role === 'admin';

    if (course.status !== 'approved' && !owner && !admin) return notFound();

    const [instructor, enrollment] = await Promise.all([
      instructorId ? User.findById(instructorId).select('name').lean<{ _id: Types.ObjectId; name?: string } | null>() : null,
      user ? Enrollment.exists({ course: course._id, student: user.id }) : null,
    ]);
    const enrolled = Boolean(enrollment);
    const canOpenMaterials = enrolled || owner || admin;

    return NextResponse.json({
      success: true,
      course: {
        _id: String(course._id),
        title: course.title,
        description: course.description,
        category: course.category,
        level: course.level,
        status: course.status,
        thumbnail: course.thumbnail ?? null,
        instructor: instructor ? { _id: String(instructor._id), name: instructor.name ?? 'Instructor' } : null,
        materials: (course.materials ?? []).map((m) => ({
          _id: String(m._id),
          type: m.type,
          title: m.title,
          description: m.description ?? '',
          ...(canOpenMaterials ? { url: m.url ?? '' } : {}),
        })),
        quizzes: (course.quizzes ?? []).map((q) => ({
          _id: String(q._id),
          question: q.question,
          options: q.options ?? [],
        })),
        quizCount: course.quizzes?.length ?? 0,
        createdAt: course.createdAt ?? null,
        updatedAt: course.updatedAt ?? null,
      },
      access: { enrolled, owner, admin },
    });
  } catch (error) {
    console.error('Error fetching course:', error instanceof Error ? error.message : error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch course', message: 'Failed to fetch course' },
      { status: 500 },
    );
  }
}
