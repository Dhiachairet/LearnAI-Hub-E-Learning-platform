'use client';

import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { BookOpenIcon, ClockIcon, PencilSquareIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { cn } from '../lib/cn';
import { useSession } from '../lib/session';
import { LogoMark } from './ui';
import { Composer, type ComposerHandle } from './chatbot/Composer';
import { TUTOR_OPEN_EVENT, type TutorOpenDetail } from './chatbot/events';
import { HistoryView } from './chatbot/HistoryView';
import { SignedOut } from './chatbot/SignedOut';
import { Thread, type Suggestion } from './chatbot/Thread';
import { useCourseContext, type TutorContext } from './chatbot/useCourseContext';
import { useTutorChat } from './chatbot/useTutorChat';

// Global AI tutor: a launcher in the bottom-right corner and a chat panel
// (full-screen sheet on phones). Rendered once from the root layout; pages can
// open it or set the current material via ./chatbot/events.

const spring = { type: 'spring', stiffness: 380, damping: 30 } as const;

function suggestionsFor(context: TutorContext | null): Suggestion[] {
  const course = context?.courseTitle;
  const material = context?.materialTitle;
  if (course) {
    const topic = material ? `"${material}"` : `the course "${course}"`;
    return [
      {
        label: 'Explain this lesson',
        prompt: material
          ? `Explain "${material}" from ${course} step by step, with a simple example.`
          : `Explain the core ideas of "${course}" step by step, with a simple example.`,
      },
      {
        label: 'Quiz me',
        prompt: `Quiz me on ${topic}. Ask one multiple-choice question at a time and wait for my answer before giving feedback.`,
      },
      { label: 'Summarise', prompt: `Summarise the key points of ${topic} as a short list.` },
    ];
  }
  return [
    {
      label: 'Explain a concept',
      prompt: "I'd like a concept explained. Ask me which one, then explain it simply with an example.",
    },
    {
      label: 'Quiz me',
      prompt: "Quiz me on something I'm studying. Ask me the topic first, then one multiple-choice question at a time.",
    },
    {
      label: 'Summarise',
      prompt: "Help me summarise what I'm studying. Ask for the topic or my notes, then give me the key points as a short list.",
    },
  ];
}

function HeaderButton({
  label,
  onClick,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={cn(
        'flex h-9 w-9 items-center justify-center rounded-full transition-colors duration-200 [&_svg]:h-[18px] [&_svg]:w-[18px]',
        pressed ? 'bg-bone text-night' : 'text-bone-muted hover:bg-night-3 hover:text-bone',
      )}
    >
      {children}
    </button>
  );
}

function ContextChip({ context }: { context: TutorContext | null }) {
  if (!context || (!context.courseTitle && !context.loading)) {
    return <p className="text-[12.5px] text-bone-muted">Ask about any course, concept or quiz.</p>;
  }
  return (
    <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-night-line bg-night-2 py-1 pl-1 pr-3 text-[12.5px]">
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand text-brand-fg">
        <BookOpenIcon className="h-3 w-3" strokeWidth={2} />
      </span>
      {context.courseTitle ? (
        <span className="min-w-0 truncate" title={[context.courseTitle, context.materialTitle].filter(Boolean).join(' / ')}>
          <span className="text-bone">{context.courseTitle}</span>
          {context.materialTitle && (
            <>
              <span className="mx-1.5 text-bone-muted/70">/</span>
              <span className="text-bone-muted">{context.materialTitle}</span>
            </>
          )}
        </span>
      ) : (
        <span className="text-bone-muted">Reading this course…</span>
      )}
    </div>
  );
}

export default function Chatbot() {
  const pathname = usePathname();
  const { user, ready } = useSession();
  const reduce = useReducedMotion();
  const titleId = useId();

  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'chat' | 'history'>('chat');
  const [draft, setDraft] = useState('');
  const composer = useRef<ComposerHandle>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const wasOpen = useRef(false);

  const hidden = !pathname || pathname.startsWith('/auth');
  const needsRole = Boolean(user && (user.needsRoleSelection || !user.role));
  const signedIn = Boolean(user) && !needsRole;
  const userId = user?.id ?? null;

  const chat = useTutorChat();
  const context = useCourseContext(pathname, open && signedIn, userId);
  const sendContext = { courseId: context?.courseId ?? null, materialId: context?.materialId ?? null };

  // Latest values for the window event listener below.
  const latest = useRef({ hidden, signedIn, sendContext, send: chat.send });
  useEffect(() => {
    latest.current = { hidden, signedIn, sendContext, send: chat.send };
  });

  // A different (or no) account must never see the previous conversations.
  const { forget } = chat;
  useEffect(() => {
    forget();
    setView('chat');
    setDraft('');
  }, [userId, forget]);

  useEffect(() => {
    if (hidden) setOpen(false);
  }, [hidden]);

  // On phones the sheet covers the page, so close it when the route changes
  // (e.g. a link inside an answer). On larger screens it stays open.
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    if (window.matchMedia('(max-width: 639px)').matches) setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const { hidden: isHidden, signedIn: canSend, sendContext: ctx, send } = latest.current;
      if (isHidden) return;
      const detail = (e as CustomEvent<TutorOpenDetail>).detail ?? {};
      setOpen(true);
      setView('chat');
      const prompt = detail.prompt?.trim();
      if (!prompt) return;
      if (canSend && detail.send && send(prompt, ctx)) return;
      setDraft(prompt);
    };
    window.addEventListener(TUTOR_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(TUTOR_OPEN_EVENT, onOpen);
  }, []);

  // Phones get a full-screen sheet: lock the page behind it.
  useEffect(() => {
    if (!open || !window.matchMedia('(max-width: 639px)').matches) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  // On open, focus the composer (desktop) or the sheet itself (phones, so the
  // keyboard doesn't pop up); return focus to the launcher when closing.
  useEffect(() => {
    const wasOpenBefore = wasOpen.current;
    wasOpen.current = open;
    if (!open) {
      if (wasOpenBefore) launcher.current?.focus();
      return;
    }
    const desktop = window.matchMedia('(min-width: 640px)').matches;
    const frame = requestAnimationFrame(() => {
      if (desktop && composer.current) composer.current.focus();
      else panel.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  if (!ready || hidden) return null;

  const close = () => setOpen(false);
  const submit = () => {
    if (chat.send(draft, sendContext)) setDraft('');
  };
  const newConversation = () => {
    chat.reset();
    setDraft('');
    setView('chat');
    requestAnimationFrame(() => composer.current?.focus());
  };
  const toggleHistory = () => {
    if (view === 'history') {
      setView('chat');
      return;
    }
    setView('history');
    if (chat.history.status !== 'ready') void chat.loadHistory();
  };
  const openFromHistory = async (id: string) => {
    const opened = await chat.openChat(id);
    if (opened) setView('chat');
    return opened;
  };

  const signInHref = `/auth/signin?next=${encodeURIComponent(pathname)}`;

  return (
    <>
      <AnimatePresence>
        {!open && (
          <motion.button
            key="tutor-launcher"
            ref={launcher}
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open AI tutor"
            aria-haspopup="dialog"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.92 }}
            transition={spring}
            whileTap={reduce ? undefined : { scale: 0.96 }}
            className={cn(
              'group fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-40 flex h-[52px] w-[52px] items-center justify-center gap-2.5 rounded-full',
              'bg-brand text-brand-fg shadow-[0_14px_36px_-14px_rgb(20_42_79/0.6)] ring-1 ring-ink/10 transition-colors duration-200',
              // Phones: a brand-coloured circle (the mark's tile melts into it). Larger screens: ink pill with a label.
              'sm:bottom-6 sm:right-6 sm:w-auto sm:justify-start sm:bg-ink sm:pl-2 sm:pr-5 sm:text-bone sm:ring-bone/15 sm:hover:bg-ink-2',
            )}
          >
            <LogoMark className="h-9 w-9 transition-transform duration-500 ease-out group-hover:rotate-[60deg]" />
            <span className="hidden text-[14px] font-medium tracking-tight sm:inline">Ask tutor</span>
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <motion.section
            key="tutor-panel"
            ref={panel}
            tabIndex={-1}
            role="dialog"
            aria-labelledby={titleId}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                close();
              }
            }}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.97 }}
            transition={spring}
            style={{ transformOrigin: 'bottom right' }}
            className="fixed inset-0 z-[60] flex flex-col overflow-hidden bg-card outline-none sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[min(640px,calc(100dvh-3rem))] sm:w-[400px] sm:rounded-2xl sm:border sm:border-line sm:shadow-[0_40px_100px_-32px_rgb(20_42_79/0.55)]"
          >
            <header className="on-night relative shrink-0 overflow-hidden bg-night px-4 pb-4 pt-[max(0.875rem,env(safe-area-inset-top))] text-bone sm:pt-3.5">
              <div
                aria-hidden
                className="dot-grid-night pointer-events-none absolute inset-0 opacity-50 [mask-image:linear-gradient(to_bottom,#000,transparent_85%)]"
              />
              <div className="relative flex items-center gap-3">
                <LogoMark className="h-9 w-9 rounded-[10px]" />
                <h2 id={titleId} className="min-w-0 flex-1 font-display text-[27px] leading-none">
                  AI <em>tutor</em>
                </h2>
                <div className="-mr-1 flex items-center gap-0.5">
                  {signedIn && (
                    <>
                      <HeaderButton label="New conversation" onClick={newConversation}>
                        <PencilSquareIcon strokeWidth={1.6} />
                      </HeaderButton>
                      <HeaderButton label="Conversation history" pressed={view === 'history'} onClick={toggleHistory}>
                        <ClockIcon strokeWidth={1.6} />
                      </HeaderButton>
                    </>
                  )}
                  <HeaderButton label="Close tutor" onClick={close}>
                    <XMarkIcon strokeWidth={1.7} />
                  </HeaderButton>
                </div>
              </div>
              <div className="relative mt-3.5 flex min-h-7 items-center">
                <ContextChip context={signedIn ? context : null} />
              </div>
            </header>

            {!signedIn ? (
              <SignedOut next={pathname} needsRole={needsRole} />
            ) : view === 'history' ? (
              <HistoryView
                status={chat.history.status}
                chats={chat.history.chats}
                activeId={chat.chatId}
                openingId={chat.openingChat}
                onOpen={openFromHistory}
                onDelete={chat.deleteChat}
                onRetry={() => void chat.loadHistory()}
                onNew={newConversation}
              />
            ) : (
              <>
                <Thread
                  messages={chat.messages}
                  busy={chat.busy}
                  courseTitle={context?.courseTitle ?? null}
                  suggestions={suggestionsFor(context)}
                  onPick={(s) => chat.send(s.prompt, sendContext)}
                  failure={chat.failure}
                  onRetry={() => chat.retry(sendContext)}
                  signInHref={signInHref}
                />
                <Composer
                  ref={composer}
                  value={draft}
                  onChange={setDraft}
                  onSend={submit}
                  onStop={chat.stop}
                  busy={chat.busy}
                  placeholder={context?.courseTitle ? 'Ask about this course…' : 'Ask the tutor anything…'}
                />
              </>
            )}
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
