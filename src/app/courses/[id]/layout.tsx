import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache, type ReactNode } from 'react';
import { isValidObjectId } from 'mongoose';
import connectDB from '../../lib/db';
import Course from '../../model/Course';

type CourseMeta = { title?: string; description?: string; status?: string };

// One lookup per request, shared by generateMetadata and the layout.
const getCourseMeta = cache(async (id: string): Promise<CourseMeta | null | 'error'> => {
  if (!isValidObjectId(id)) return null;
  try {
    await connectDB();
    return await Course.findById(id).select('title description status').lean<CourseMeta>();
  } catch {
    return 'error';
  }
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const course = await getCourseMeta(id);
  // Only approved courses get their own title; drafts stay private.
  if (!course || course === 'error' || course.status !== 'approved' || !course.title) {
    return { title: 'Course' };
  }
  return {
    title: course.title,
    description: String(course.description ?? '').slice(0, 160),
  };
}

export default async function CourseLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  // 404 only when the course doesn't exist at all. Non-approved courses are
  // still rendered: owners and admins preview them with a token the server
  // can't see here. A database error falls through to the client page.
  if ((await getCourseMeta(id)) === null) notFound();
  return children;
}
