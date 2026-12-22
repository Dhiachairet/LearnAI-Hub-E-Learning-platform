import mongoose, { isValidObjectId } from 'mongoose';
import { NextResponse, type NextRequest } from 'next/server';
import { requireAuth } from '@/app/lib/auth';
import connectDB from '@/app/lib/db';
import Chat, { type IMessage } from '@/app/model/Chat';
import Course from '@/app/model/Course';
import { chunkText, isAbortError, midStreamMessage, startTutorStream, TutorError } from './gemini';
import {
  buildContents,
  chatTitle,
  LIMITS,
  loadCourseContext,
  parseChatRequest,
  rateLimit,
  systemPrompt,
  type ChatTurn,
  type CourseContext,
} from './tutor';

// AI tutor conversations.
//   GET    /auth/api/chat              → { success, chats: ChatSummary[] }   (the caller's recent chats)
//   GET    /auth/api/chat?chatId=<id>  → { success, chat }                    (one of the caller's chats)
//   POST   /auth/api/chat              → text/event-stream of `data: {...}` events:
//            { text } chunks, then optionally { error }, then { done: true, chatId }
//          body: { message, history?, chatId?, courseId?, materialId? }
//   DELETE /auth/api/chat?chatId=<id>  → { success }
// Every method requires a valid Bearer token; chats are always scoped to it.

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function jsonError(status: number, error: string, headers?: HeadersInit) {
  return NextResponse.json({ success: false, error, message: error }, { status, headers });
}

function userObjectId(id: string) {
  return isValidObjectId(id) ? new mongoose.Types.ObjectId(id) : null;
}

export async function GET(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth.error) return auth.error;
  const userId = userObjectId(auth.user.id);
  if (!userId) return jsonError(401, 'Authentication required');

  const chatId = req.nextUrl.searchParams.get('chatId');
  if (chatId !== null && !isValidObjectId(chatId)) return jsonError(400, 'Invalid chatId');

  try {
    await connectDB();

    if (chatId) {
      const chat = await Chat.findOne({ _id: chatId, userId, isActive: true })
        .select('title courseId messages lastUpdated')
        .lean();
      if (!chat) return jsonError(404, 'Conversation not found');
      return NextResponse.json({
        success: true,
        chat: {
          _id: String(chat._id),
          title: chat.title ?? 'Conversation',
          courseId: chat.courseId ? String(chat.courseId) : null,
          lastUpdated: chat.lastUpdated,
          messages: (chat.messages ?? []).map((m) => ({ role: m.role, content: m.content, timestamp: m.timestamp })),
        },
      });
    }

    const rows = await Chat.aggregate<{
      _id: mongoose.Types.ObjectId;
      title?: string;
      courseId?: mongoose.Types.ObjectId;
      courseTitle?: string;
      lastUpdated: Date;
      messageCount: number;
    }>([
      { $match: { userId, isActive: true } },
      { $sort: { lastUpdated: -1 } },
      { $limit: 30 },
      { $lookup: { from: Course.collection.name, localField: 'courseId', foreignField: '_id', as: 'course' } },
      {
        $project: {
          title: 1,
          courseId: 1,
          lastUpdated: 1,
          messageCount: { $size: { $ifNull: ['$messages', []] } },
          courseTitle: { $arrayElemAt: ['$course.title', 0] },
        },
      },
    ]);

    return NextResponse.json({
      success: true,
      chats: rows.map((c) => ({
        _id: String(c._id),
        title: c.title || 'Conversation',
        courseId: c.courseId ? String(c.courseId) : null,
        courseTitle: c.courseTitle ?? null,
        lastUpdated: c.lastUpdated,
        messageCount: c.messageCount,
      })),
    });
  } catch (error) {
    console.error('[tutor] failed to load chats:', error instanceof Error ? error.message : error);
    return jsonError(500, 'Failed to load conversations');
  }
}

export async function DELETE(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth.error) return auth.error;
  const userId = userObjectId(auth.user.id);
  if (!userId) return jsonError(401, 'Authentication required');

  const chatId = req.nextUrl.searchParams.get('chatId');
  if (!chatId || !isValidObjectId(chatId)) return jsonError(400, 'Invalid chatId');

  try {
    await connectDB();
    const result = await Chat.deleteOne({ _id: chatId, userId });
    if (result.deletedCount === 0) return jsonError(404, 'Conversation not found');
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[tutor] failed to delete chat:', error instanceof Error ? error.message : error);
    return jsonError(500, 'Failed to delete conversation');
  }
}

export async function POST(req: NextRequest) {
  const auth = requireAuth(req);
  if (auth.error) return auth.error;
  const { user } = auth;
  const userId = userObjectId(user.id);
  if (!userId) return jsonError(401, 'Authentication required');

  // Route handlers have no body size limit of their own.
  const declaredSize = Number(req.headers.get('content-length') ?? 0);
  if (declaredSize > LIMITS.bodyBytes) return jsonError(413, 'Request is too large');
  let body: unknown;
  try {
    const raw = await req.text();
    if (raw.length > LIMITS.bodyBytes) return jsonError(413, 'Request is too large');
    body = JSON.parse(raw);
  } catch {
    return jsonError(400, 'Invalid JSON body');
  }
  const parsed = parseChatRequest(body);
  if ('error' in parsed) return jsonError(400, parsed.error);
  const { message, chatId, materialId } = parsed;

  const retryAfter = rateLimit(user.id);
  if (retryAfter > 0) {
    return jsonError(429, 'You are sending questions very quickly. Please wait a moment.', {
      'Retry-After': String(retryAfter),
    });
  }

  let history: ChatTurn[] = parsed.history;
  let existingChatId: string | null = null;
  let course: CourseContext | null = null;

  try {
    await connectDB();

    // Continue a stored conversation only when it belongs to this user; its
    // stored messages are the history. Anything else starts a new chat.
    let storedCourseId: string | null = null;
    if (chatId) {
      const existing = await Chat.findOne({ _id: chatId, userId, isActive: true })
        .select({ courseId: 1, messages: { $slice: -LIMITS.historyMessages } })
        .lean();
      if (existing) {
        existingChatId = String(existing._id);
        storedCourseId = existing.courseId ? String(existing.courseId) : null;
        history = (existing.messages ?? []).map((m) => ({ role: m.role, content: m.content }));
      }
    }

    const courseId = parsed.courseId ?? storedCourseId;
    if (courseId) course = await loadCourseContext(courseId, materialId, user);
  } catch (error) {
    console.error('[tutor] failed to prepare chat:', error instanceof Error ? error.message : error);
    return jsonError(500, 'Could not start the conversation. Please try again.');
  }

  let stream: Awaited<ReturnType<typeof startTutorStream>>;
  try {
    stream = await startTutorStream({
      contents: buildContents(history, message),
      systemInstruction: systemPrompt(course),
      signal: req.signal,
    });
  } catch (error) {
    if (isAbortError(error)) return new Response(null, { status: 499 });
    const tutorError = error instanceof TutorError ? error : new TutorError('The AI tutor is unavailable right now.', 502);
    return jsonError(tutorError.status, tutorError.message);
  }

  // The SDK also exposes an aggregated `response` promise; we only read the
  // stream, so keep a failed aggregate from surfacing as an unhandled rejection.
  stream.result.response.catch(() => undefined);

  const encoder = new TextEncoder();
  let cancelled = false;

  const body$ = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (payload: Record<string, unknown>) => {
        if (cancelled) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          cancelled = true;
        }
      };

      let answer = '';
      let failure: string | null = null;
      try {
        for await (const chunk of stream.result.stream) {
          if (cancelled) break;
          const text = chunkText(chunk);
          if (!text) continue;
          answer += text;
          send({ text });
        }
      } catch (error) {
        if (isAbortError(error) || cancelled) {
          cancelled = true;
        } else {
          failure = midStreamMessage(error);
          if (!(error instanceof TutorError)) {
            console.error(`[tutor] stream from "${stream.model}" failed:`, error instanceof Error ? error.message : error);
          }
        }
      }

      if (!answer && !failure && !cancelled) {
        failure = "The tutor didn't return an answer. Try rephrasing your question.";
      }

      // Only complete answers are stored: failed or stopped exchanges are
      // dropped, so a retry never duplicates the question in the history.
      let savedChatId = existingChatId;
      if (answer.trim() && !failure && !cancelled) {
        try {
          savedChatId = await saveExchange({ userId, chatId: existingChatId, courseId: course?.id ?? null, message, answer });
        } catch (error) {
          console.error('[tutor] failed to save chat:', error instanceof Error ? error.message : error);
        }
      }

      if (failure) send({ error: failure });
      send({ done: true, chatId: savedChatId });
      if (!cancelled) {
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
    cancel() {
      cancelled = true;
    },
  });

  return new Response(body$, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}

async function saveExchange({
  userId,
  chatId,
  courseId,
  message,
  answer,
}: {
  userId: mongoose.Types.ObjectId;
  chatId: string | null;
  courseId: string | null;
  message: string;
  answer: string;
}): Promise<string> {
  const now = new Date();
  const messages: IMessage[] = [
    { role: 'user', content: message, timestamp: now },
    { role: 'assistant', content: answer, timestamp: new Date() },
  ];

  if (chatId) {
    const updated = await Chat.findOneAndUpdate(
      { _id: chatId, userId, isActive: true },
      {
        $push: { messages: { $each: messages, $slice: -LIMITS.storedMessages } },
        $set: { lastUpdated: new Date() },
      },
      { projection: { _id: 1 } },
    ).lean();
    if (updated) return String(updated._id);
  }

  const created = await Chat.create({
    userId,
    ...(courseId ? { courseId } : {}),
    title: chatTitle(message),
    messages,
    lastUpdated: new Date(),
  });
  return String(created._id);
}
