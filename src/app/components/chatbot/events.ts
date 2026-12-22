// Public hooks into the global AI tutor widget (rendered once in the root
// layout). Pages call these instead of rendering their own chat UI.
//
//   import { openTutor, setTutorFocus } from '@/app/components/chatbot/events';
//
//   // course player: tell the tutor which material is open; clear on unmount
//   useEffect(() => {
//     setTutorFocus({ courseId, materialId: material._id, materialTitle: material.title });
//     return () => setTutorFocus(null);
//   }, [courseId, material]);
//
//   // "Ask the tutor" button
//   openTutor({ prompt: `Explain "${material.title}"`, send: true });

export const TUTOR_OPEN_EVENT = 'learnai:tutor-open';
export const TUTOR_FOCUS_EVENT = 'learnai:tutor-focus';

export type TutorOpenDetail = {
  /** Question to put in the composer. */
  prompt?: string;
  /** Send the prompt straight away (signed-in users only). */
  send?: boolean;
};

export type TutorFocus = {
  courseId: string;
  materialId?: string | null;
  materialTitle?: string | null;
};

let currentFocus: TutorFocus | null = null;

/** Opens the tutor panel, optionally with a prompt. */
export function openTutor(detail: TutorOpenDetail = {}) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<TutorOpenDetail>(TUTOR_OPEN_EVENT, { detail }));
}

/**
 * Tells the tutor which course material the student is looking at, so the
 * context chip and the answers can refer to it. Pass null to clear.
 */
export function setTutorFocus(focus: TutorFocus | null) {
  currentFocus = focus;
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<TutorFocus | null>(TUTOR_FOCUS_EVENT, { detail: focus }));
}

/** Last focus set, for listeners that mount after the page announced it. */
export function getTutorFocus(): TutorFocus | null {
  return currentFocus;
}
