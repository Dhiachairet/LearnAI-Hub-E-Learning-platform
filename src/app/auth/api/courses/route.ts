import { NextResponse } from 'next/server';
import type { Types } from 'mongoose';
import connectDB from '@/app/lib/db';
import Course from '@/app/model/Course';

export const dynamic = 'force-dynamic';

interface ListedCourse {
  _id: Types.ObjectId;
  title: string;
  description: string;
  category: string;
  level: string;
  thumbnail?: string;
  instructor: { _id: Types.ObjectId; name?: string } | null;
  materials?: { _id: Types.ObjectId; type: string; title: string; description?: string }[];
  quizzes?: { _id: Types.ObjectId }[];
  createdAt?: Date;
  updatedAt?: Date;
}

/** Public catalogue: approved courses only, no material URLs or quiz answers. */
export async function GET() {
  try {
    await connectDB();

    const courses = await Course.find({ status: 'approved' })
      .select(
        'title description category level thumbnail instructor ' +
          'materials._id materials.type materials.title materials.description quizzes._id createdAt updatedAt',
      )
      .populate('instructor', 'name')
      .sort({ createdAt: -1 })
      .lean<ListedCourse[]>();

    return NextResponse.json({
      success: true,
      courses: courses.map((course) => ({
        _id: String(course._id),
        title: course.title,
        description: course.description,
        category: course.category,
        level: course.level,
        thumbnail: course.thumbnail ?? null,
        instructor: course.instructor
          ? { _id: String(course.instructor._id), name: course.instructor.name ?? 'Instructor' }
          : null,
        materials: (course.materials ?? []).map((m) => ({
          _id: String(m._id),
          type: m.type,
          title: m.title,
          description: m.description ?? '',
        })),
        quizCount: course.quizzes?.length ?? 0,
        createdAt: course.createdAt ?? null,
        updatedAt: course.updatedAt ?? null,
      })),
    });
  } catch (error) {
    console.error('Error fetching courses:', error instanceof Error ? error.message : error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch courses', message: 'Failed to fetch courses' },
      { status: 500 },
    );
  }
}
