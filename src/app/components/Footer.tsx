import Link from 'next/link';
import { Logo } from './ui';

const columns = [
  {
    title: 'Learn',
    links: [
      { label: 'Browse courses', href: '/courses' },
      { label: 'How it works', href: '/#how-it-works' },
      { label: 'AI tutor', href: '/#ai-tutor' },
    ],
  },
  {
    title: 'Teach',
    links: [
      { label: 'Become an instructor', href: '/auth/signup' },
      { label: 'Instructor dashboard', href: '/dashboard/instructor' },
    ],
  },
  {
    title: 'Account',
    links: [
      { label: 'Log in', href: '/auth/signin' },
      { label: 'Create an account', href: '/auth/signup' },
      { label: 'My learning', href: '/dashboard/student' },
    ],
  },
];

export default function Footer() {
  return (
    <footer id="about" className="on-night relative overflow-hidden bg-night text-bone">
      <div className="dot-grid-night pointer-events-none absolute inset-0 opacity-60" aria-hidden />
      <div className="relative mx-auto max-w-7xl px-5 pt-20 sm:px-8">
        <div className="grid gap-12 border-b border-night-line pb-14 lg:grid-cols-[1.3fr_2fr]">
          <div className="max-w-sm">
            <Logo tone="night" />
            <p className="mt-6 text-[15px] leading-relaxed text-bone-muted">
              LearnAI Hub pairs expert-led courses with an AI tutor that knows which lesson you&apos;re on — so you
              can ask the question you&apos;d be too shy to ask in class.
            </p>
            <p className="eyebrow mt-8 flex items-center gap-2 text-bone-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-on-night" aria-hidden />
              Open for enrolment
            </p>
          </div>

          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
            {columns.map((col) => (
              <div key={col.title}>
                <p className="eyebrow mb-5 text-bone-muted">{col.title}</p>
                <ul className="space-y-3">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <Link href={link.href} className="link-underline text-[15px] text-bone/90 transition-colors hover:text-white">
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3 py-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="eyebrow text-bone-muted">© {new Date().getFullYear()} LearnAI Hub</p>
          <p className="eyebrow text-bone-muted">Courses · Quizzes · Certificates · AI tutor</p>
        </div>

        <p
          aria-hidden
          className="pointer-events-none -mb-[0.22em] select-none whitespace-nowrap text-center font-display text-[21vw] leading-[0.8] tracking-[-0.04em] text-bone/[0.06] lg:text-[17rem]"
        >
          Learn<span className="italic">AI</span> Hub
        </p>
      </div>
    </footer>
  );
}
