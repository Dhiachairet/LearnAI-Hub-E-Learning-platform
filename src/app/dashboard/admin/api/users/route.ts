import { Types } from 'mongoose';
import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import connectDB from '@/app/lib/db';
import { requireAdmin } from '../_lib/guard';
import User from '@/app/model/User';
import Course from '@/app/model/Course';
import Enrollment from '@/app/model/Enrollment';
import QuizAttempt from '@/app/model/QuizAttempt';
import Chat from '@/app/model/Chat';
import {
  dbError,
  escapeRegex,
  fail,
  isNonEmptyString,
  normaliseEmail,
  parseObjectId,
  readJson,
  revalidateCatalogue,
} from '../_lib/respond';

export const dynamic = 'force-dynamic';

const ROLES = ['student', 'instructor', 'admin'] as const;
type AssignableRole = (typeof ROLES)[number];
const isRole = (value: unknown): value is AssignableRole =>
  typeof value === 'string' && (ROLES as readonly string[]).includes(value);

const MIN_PASSWORD = 8;
const MAX_NAME = 120;
const DUPLICATE_EMAIL = 'A user with this email already exists';

// Only these fields ever leave the server — never the password hash.
const PUBLIC_FIELDS = 'name email role image createdAt';

type LeanUser = { _id: unknown; name?: string; email?: string; role?: string; image?: string; createdAt?: Date };

function toPublicUser(user: LeanUser, extra: { coursesCreated?: number; coursesEnrolled?: number } = {}) {
  return {
    _id: String(user._id),
    name: user.name ?? '',
    email: user.email ?? '',
    role: user.role ?? '',
    image: user.image,
    createdAt: user.createdAt,
    ...extra,
  };
}

async function emailTaken(email: string, exceptId?: string) {
  const filter: Record<string, unknown> = { email: { $regex: `^${escapeRegex(email)}$`, $options: 'i' } };
  if (exceptId) filter._id = { $ne: exceptId };
  return Boolean(await User.exists(filter));
}

// GET — every user with real per-user counts, plus role totals.
export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    await connectDB();

    const courseIds = await Course.distinct('_id');
    const [users, owned, enrolled, pendingApprovals] = await Promise.all([
      User.find().select(PUBLIC_FIELDS).sort({ createdAt: -1 }).lean<LeanUser[]>(),
      Course.aggregate<{ _id: unknown; count: number }>([{ $group: { _id: '$instructor', count: { $sum: 1 } } }]),
      Enrollment.aggregate<{ _id: unknown; count: number }>([
        { $match: { course: { $in: courseIds } } },
        { $group: { _id: '$student', count: { $sum: 1 } } },
      ]),
      Course.countDocuments({ status: 'pending' }),
    ]);

    const ownedBy = new Map(owned.map((row) => [String(row._id), row.count]));
    const enrolledBy = new Map(enrolled.map((row) => [String(row._id), row.count]));

    const stats = { totalUsers: users.length, students: 0, instructors: 0, admins: 0, unassigned: 0 };
    for (const user of users) {
      if (user.role === 'student') stats.students += 1;
      else if (user.role === 'instructor') stats.instructors += 1;
      else if (user.role === 'admin') stats.admins += 1;
      else stats.unassigned += 1;
    }

    return NextResponse.json({
      success: true,
      users: users.map((user) =>
        toPublicUser(user, {
          coursesCreated: ownedBy.get(String(user._id)) ?? 0,
          coursesEnrolled: enrolledBy.get(String(user._id)) ?? 0,
        }),
      ),
      stats,
      pendingApprovals,
    });
  } catch (error) {
    return dbError(error, 'Could not load users', 'Admin users GET');
  }
}

// POST — create an account with an explicit role and password.
export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const body = await readJson(request);
  if (!body) return fail(400, 'Invalid request body');

  const name = isNonEmptyString(body.name) ? body.name.trim() : '';
  const email = normaliseEmail(body.email);
  const { role, password } = body;

  if (!name || name.length > MAX_NAME) return fail(400, 'Please enter a name (up to 120 characters)');
  if (!email) return fail(400, 'Please enter a valid email address');
  if (!isRole(role)) return fail(400, 'Role must be student, instructor or admin');
  if (typeof password !== 'string' || password.length < MIN_PASSWORD || password.length > 200) {
    return fail(400, `Password must be at least ${MIN_PASSWORD} characters`);
  }

  try {
    await connectDB();

    if (await emailTaken(email)) return fail(409, DUPLICATE_EMAIL);

    const user = await User.create({
      name,
      email,
      role,
      // Hashed here so the model's pre-save hook never stores it as given.
      password: await bcrypt.hash(password, 10),
    });

    return NextResponse.json(
      {
        success: true,
        message: 'User created',
        user: toPublicUser(user.toObject() as LeanUser),
      },
      { status: 201 },
    );
  } catch (error) {
    return dbError(error, 'Could not create the user', 'Admin users POST', DUPLICATE_EMAIL);
  }
}

// PUT — update name, email and/or role. Admins can't change their own role.
export async function PUT(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const body = await readJson(request);
  if (!body) return fail(400, 'Invalid request body');

  const id = parseObjectId(body.id);
  if (!id) return fail(400, 'A valid user id is required');

  const update: Record<string, unknown> = {};

  if (body.name !== undefined) {
    if (!isNonEmptyString(body.name) || body.name.trim().length > MAX_NAME) {
      return fail(400, 'Please enter a name (up to 120 characters)');
    }
    update.name = body.name.trim();
  }

  if (body.email !== undefined) {
    const email = normaliseEmail(body.email);
    if (!email) return fail(400, 'Please enter a valid email address');
    update.email = email;
  }

  if (body.role !== undefined) {
    if (!isRole(body.role)) return fail(400, 'Role must be student, instructor or admin');
    if (id === auth.user.id && body.role !== 'admin') {
      return fail(403, "You can't remove your own admin access");
    }
    update.role = body.role;
  }

  if (Object.keys(update).length === 0) return fail(400, 'Nothing to update');

  try {
    await connectDB();

    if (typeof update.email === 'string' && (await emailTaken(update.email, id))) {
      return fail(409, DUPLICATE_EMAIL);
    }

    const user = await User.findByIdAndUpdate(id, update, { new: true, runValidators: true })
      .select(PUBLIC_FIELDS)
      .lean<LeanUser>();

    if (!user) return fail(404, 'User not found');

    return NextResponse.json({ success: true, message: 'User updated', user: toPublicUser(user) });
  } catch (error) {
    return dbError(error, 'Could not update the user', 'Admin users PUT', DUPLICATE_EMAIL);
  }
}

// DELETE ?id= — removes the user and their learning data. Refuses (409) while
// they still own courses, and admins can't delete themselves.
export async function DELETE(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const id = parseObjectId(new URL(request.url).searchParams.get('id'));
  if (!id) return fail(400, 'A valid user id is required');
  if (id === auth.user.id) return fail(403, "You can't delete your own account");

  try {
    await connectDB();

    const user = await User.findById(id).select('name role').lean<LeanUser>();
    if (!user) return fail(404, 'User not found');

    const ownedCourses = await Course.countDocuments({ instructor: id });
    if (ownedCourses > 0) {
      const who = user.name || 'This user';
      const noun = ownedCourses === 1 ? 'course' : 'courses';
      return fail(409, `${who} still owns ${ownedCourses} ${noun}. Delete their courses first, or change their role.`);
    }

    const userId = new Types.ObjectId(id);
    await Promise.all([
      Enrollment.deleteMany({ student: userId }),
      QuizAttempt.deleteMany({ studentId: userId }),
      Chat.deleteMany({ userId }),
      Course.updateMany({ students: userId }, { $pull: { students: userId } }),
    ]);
    await User.deleteOne({ _id: id });

    revalidateCatalogue();

    return NextResponse.json({ success: true, message: 'User deleted' });
  } catch (error) {
    return dbError(error, 'Could not delete the user', 'Admin users DELETE');
  }
}
