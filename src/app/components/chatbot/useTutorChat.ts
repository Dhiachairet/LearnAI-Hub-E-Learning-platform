'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { authFetch } from '../../lib/session';
import { createSSEParser } from './sse';

export type TutorMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  /** When the message was written (ms since epoch), if known. */
  at?: number;
  /** streaming: still arriving · stopped: cut short by the student · failed: not answered */
  status?: 'streaming' | 'stopped' | 'failed';
};

export type ChatSummary = {
  _id: string;
  title: string;
  courseId: string | null;
  courseTitle: string | null;
  lastUpdated: string;
  messageCount: number;
};

export type SendContext = { courseId: string | null; materialId: string | null };

type HistoryState = { status: 'idle' | 'loading' | 'ready' | 'error'; chats: ChatSummary[] };
type TutorFailure = { message: string; prompt: string | null; signIn?: boolean };

const ENDPOINT = '/auth/api/chat';
// Mirrors the server's LIMITS (auth/api/chat/tutor.ts): it only uses this much.
const HISTORY_SENT = 20;
const HISTORY_CHARS = 24000;
const MESSAGE_CHARS = 4000;

/** Most recent turns that fit the server's history budget. */
function historyFor(base: TutorMessage[]) {
  const out: { role: TutorMessage['role']; content: string }[] = [];
  let budget = HISTORY_CHARS;
  const usable = base.filter((m) => m.status !== 'failed' && m.content.trim()).slice(-HISTORY_SENT);
  for (let i = usable.length - 1; i >= 0; i--) {
    const content = usable[i].content.slice(0, MESSAGE_CHARS);
    if (content.length > budget) break;
    budget -= content.length;
    out.unshift({ role: usable[i].role, content });
  }
  return out;
}

let counter = 0;
const uid = () => `m${Date.now().toString(36)}${(counter++).toString(36)}`;

async function errorMessage(res: Response, fallback: string) {
  try {
    const data = await res.json();
    return (typeof data?.error === 'string' && data.error) || (typeof data?.message === 'string' && data.message) || fallback;
  } catch {
    return fallback;
  }
}

/** Conversation state and API calls for the tutor widget. */
export function useTutorChat() {
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [phase, setPhase] = useState<'idle' | 'waiting' | 'streaming'>('idle');
  const [failure, setFailure] = useState<TutorFailure | null>(null);
  const [history, setHistory] = useState<HistoryState>({ status: 'idle', chats: [] });
  const [openingChat, setOpeningChat] = useState<string | null>(null);

  const messagesRef = useRef(messages);
  const chatIdRef = useRef(chatId);
  const abortRef = useRef<AbortController | null>(null);
  // Bumped by forget(): responses for an earlier account are dropped.
  const epoch = useRef(0);

  useEffect(() => {
    messagesRef.current = messages;
    chatIdRef.current = chatId;
  }, [messages, chatId]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const busy = phase !== 'idle';

  const run = useCallback(async (prompt: string, base: TutorMessage[], context: SendContext) => {
    const patch = (id: string, update: Partial<TutorMessage>) =>
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...update } : m)));
    const userId = uid();
    const assistantId = uid();
    const historyPayload = historyFor(base);

    setFailure(null);
    setMessages([
      ...base,
      { id: userId, role: 'user', content: prompt, at: Date.now() },
      { id: assistantId, role: 'assistant', content: '', status: 'streaming' },
    ]);
    setPhase('waiting');

    const controller = new AbortController();
    abortRef.current = controller;
    let answer = '';

    const fail = (message: string, extra: Partial<TutorFailure> = {}) => {
      patch(userId, { status: 'failed' });
      setMessages((prev) =>
        prev.flatMap((m) => (m.id !== assistantId ? [m] : answer ? [{ ...m, status: 'stopped' as const }] : [])),
      );
      setFailure({ message, prompt, ...extra });
    };

    try {
      const res = await authFetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: prompt,
          history: historyPayload,
          chatId: chatIdRef.current,
          courseId: context.courseId,
          materialId: context.materialId,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        if (res.status === 401) {
          fail('Your session has expired. Sign in again to keep chatting.', { prompt: null, signIn: true });
        } else {
          fail(await errorMessage(res, 'The tutor is unavailable right now. Please try again.'));
        }
        return;
      }
      if (!res.body) {
        fail('The tutor sent an empty response. Please try again.');
        return;
      }

      setPhase('streaming');
      // `chatId` stays undefined unless the final `done` event arrives.
      const outcome: { error: string | null; chatId: string | null | undefined } = { error: null, chatId: undefined };

      const parser = createSSEParser((data) => {
        let event: { text?: unknown; error?: unknown; done?: unknown; chatId?: unknown };
        try {
          event = JSON.parse(data);
        } catch {
          return;
        }
        if (typeof event.text === 'string' && event.text) {
          answer += event.text;
          patch(assistantId, answer === event.text ? { content: answer, at: Date.now() } : { content: answer });
        }
        if (typeof event.error === 'string') outcome.error = event.error;
        if (event.done) outcome.chatId = typeof event.chatId === 'string' ? event.chatId : null;
      });

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          parser.push(decoder.decode(value, { stream: true }));
        }
        parser.push(decoder.decode());
        parser.flush();
      } catch (err) {
        if (controller.signal.aborted) throw err;
        outcome.error = 'The connection dropped before the answer finished. Please try again.';
      }

      if (outcome.chatId) setChatId(outcome.chatId);

      if (outcome.error) {
        fail(outcome.error);
      } else if (outcome.chatId === undefined) {
        fail('The answer was cut off. Please try again.');
      } else {
        patch(assistantId, { status: undefined, content: answer });
        setHistory((prev) => (prev.status === 'ready' ? { ...prev, status: 'idle' } : prev));
      }
    } catch (err) {
      if (controller.signal.aborted) {
        // Stopped by the student: keep what arrived, drop an empty bubble.
        setMessages((prev) =>
          prev.flatMap((m) => (m.id !== assistantId ? [m] : answer ? [{ ...m, status: 'stopped' as const }] : [])),
        );
      } else {
        fail(
          err instanceof TypeError
            ? "Couldn't reach the tutor. Check your connection and try again."
            : 'Something went wrong. Please try again.',
        );
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      // A newer request may already be running (e.g. after "New conversation").
      if (abortRef.current === null) setPhase('idle');
    }
  }, []);

  const send = useCallback(
    (text: string, context: SendContext) => {
      const prompt = text.trim();
      if (!prompt || abortRef.current) return false;
      void run(prompt, messagesRef.current, context);
      return true;
    },
    [run],
  );

  /** Re-sends the question that failed. */
  const retry = useCallback(
    (context: SendContext) => {
      if (!failure?.prompt || abortRef.current) return;
      const current = messagesRef.current;
      let failedAt = current.length - 1;
      while (failedAt >= 0 && current[failedAt].status !== 'failed') failedAt--;
      const base = failedAt === -1 ? current : current.slice(0, failedAt);
      void run(failure.prompt, base, context);
    },
    [failure, run],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  /** Starts a new, empty conversation. */
  const reset = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setMessages([]);
    setChatId(null);
    setFailure(null);
    setPhase('idle');
  }, []);

  /** Clears everything, including the history list (use when the account changes). */
  const forget = useCallback(() => {
    epoch.current += 1;
    reset();
    setHistory({ status: 'idle', chats: [] });
    setOpeningChat(null);
  }, [reset]);

  const loadHistory = useCallback(async () => {
    const started = epoch.current;
    setHistory((prev) => ({ ...prev, status: 'loading' }));
    try {
      const res = await authFetch(ENDPOINT);
      if (!res.ok) throw new Error(await errorMessage(res, 'Failed to load conversations'));
      const data = await res.json();
      if (epoch.current !== started) return;
      setHistory({ status: 'ready', chats: Array.isArray(data?.chats) ? data.chats : [] });
    } catch {
      if (epoch.current !== started) return;
      setHistory((prev) => ({ ...prev, status: 'error' }));
    }
  }, []);

  /** Loads a past conversation. Resolves to true when it opened. */
  const openChat = useCallback(async (id: string) => {
    const started = epoch.current;
    setOpeningChat(id);
    try {
      const res = await authFetch(`${ENDPOINT}?chatId=${encodeURIComponent(id)}`);
      if (epoch.current !== started) return false;
      if (!res.ok) {
        if (res.status === 404) setHistory((prev) => ({ ...prev, chats: prev.chats.filter((c) => c._id !== id) }));
        return false;
      }
      const data = await res.json();
      if (epoch.current !== started) return false;
      const stored: { role?: unknown; content?: unknown; timestamp?: unknown }[] = Array.isArray(data?.chat?.messages)
        ? data.chat.messages
        : [];
      abortRef.current?.abort();
      abortRef.current = null;
      setMessages(
        stored
          .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
          .map((m) => {
            const at = typeof m.timestamp === 'string' ? Date.parse(m.timestamp) : NaN;
            return {
              id: uid(),
              role: m.role as TutorMessage['role'],
              content: m.content as string,
              ...(Number.isNaN(at) ? {} : { at }),
            };
          }),
      );
      setChatId(id);
      setFailure(null);
      setPhase('idle');
      return true;
    } catch {
      return false;
    } finally {
      if (epoch.current === started) setOpeningChat(null);
    }
  }, []);

  const deleteChat = useCallback(
    async (id: string) => {
      const started = epoch.current;
      try {
        const res = await authFetch(`${ENDPOINT}?chatId=${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!res.ok && res.status !== 404) return false;
        if (epoch.current !== started) return true;
        setHistory((prev) => ({ ...prev, chats: prev.chats.filter((c) => c._id !== id) }));
        if (chatIdRef.current === id) reset();
        return true;
      } catch {
        return false;
      }
    },
    [reset],
  );

  return {
    messages,
    chatId,
    phase,
    busy,
    failure,
    history,
    openingChat,
    send,
    retry,
    stop,
    reset,
    forget,
    loadHistory,
    openChat,
    deleteChat,
  };
}
