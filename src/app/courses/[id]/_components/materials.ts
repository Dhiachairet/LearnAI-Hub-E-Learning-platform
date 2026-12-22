import { DocumentTextIcon, PhotoIcon, PlayCircleIcon } from '@heroicons/react/24/outline';
import type { ComponentType, SVGProps } from 'react';
import type { CertificateData, CourseDetail, Enrollment, MaterialType } from './types';

export const PASS_RATIO = 0.7;

export const passMark = (total: number) => Math.ceil(total * PASS_RATIO);

export const MATERIAL_META: Record<
  MaterialType,
  { label: string; noun: [string, string]; Icon: ComponentType<SVGProps<SVGSVGElement>> }
> = {
  youtube: { label: 'Video', noun: ['video', 'videos'], Icon: PlayCircleIcon },
  pdf: { label: 'PDF', noun: ['PDF reading', 'PDF readings'], Icon: DocumentTextIcon },
  image: { label: 'Image', noun: ['image', 'images'], Icon: PhotoIcon },
};

export function materialMeta(type: string) {
  return MATERIAL_META[(type in MATERIAL_META ? type : 'pdf') as MaterialType];
}

export const pad = (n: number) => String(n).padStart(2, '0');

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Allows http(s) URLs and same-site paths only (never javascript: etc.). */
export function safeUrl(url?: string | null): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (/^[\w-]+\/[^:]*$/.test(trimmed)) return `/${trimmed}`;
  return null;
}

/** Extracts the 11-character video id from any common YouTube URL. */
export function youtubeId(url: string): string | null {
  const valid = (id?: string | null) => (id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null);
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^(www|m|music)\./, '');
    if (host === 'youtu.be') return valid(parsed.pathname.split('/')[1]);
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const fromQuery = valid(parsed.searchParams.get('v'));
      if (fromQuery) return fromQuery;
      const match = parsed.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/);
      return valid(match?.[1]);
    }
  } catch {
    /* not a URL */
  }
  return null;
}

/**
 * Progress as the server computes it: each material is a step, plus the quiz.
 * An issued certificate always counts as completed, even if a quiz was added
 * to the course afterwards (the dashboard shows it as completed too).
 */
export function learningState(course: CourseDetail, enrollment: Enrollment | null, certificate?: CertificateData | null) {
  const doneIds = new Set((enrollment?.completedMaterials ?? []).map((m) => String(m.materialId)));
  const isDone = (materialId: string) => doneIds.has(materialId);
  const total = course.materials.length;
  const done = course.materials.filter((m) => isDone(m._id)).length;
  const hasQuiz = course.quizzes.length > 0;
  const allDone = done >= total;
  const quizPassed = Boolean(enrollment?.quizPassed);
  const completed = Boolean(enrollment?.completed) && (!hasQuiz || quizPassed || Boolean(certificate));
  // Same gate as /auth/api/quiz/attempt: lessons added after completion don't relock the quiz.
  const quizUnlocked = allDone || Boolean(enrollment?.completed);
  const steps = total + (hasQuiz ? 1 : 0);
  const doneSteps = done + (hasQuiz && quizPassed ? 1 : 0);
  const percent = completed ? 100 : steps > 0 ? Math.round((doneSteps / steps) * 100) : 0;
  return { isDone, total, done, hasQuiz, allDone, quizPassed, quizUnlocked, completed, percent };
}

export function materialSummary(course: CourseDetail) {
  const counts = new Map<MaterialType, number>();
  for (const m of course.materials) counts.set(m.type, (counts.get(m.type) ?? 0) + 1);
  return Array.from(counts.entries()).map(([type, count]) => {
    const meta = materialMeta(type);
    return { type, count, Icon: meta.Icon, text: plural(count, meta.noun[0], meta.noun[1]) };
  });
}

export function formatDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}
