'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type ComponentType, type ReactNode, type SVGProps } from 'react';
import {
  ArrowLeftIcon,
  ArrowRightOnRectangleIcon,
  Bars3Icon,
  MagnifyingGlassIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { cn } from '../lib/cn';
import { logout as defaultLogout, useSession } from '../lib/session';
import { Avatar, Logo } from './ui';

export type DashboardNavItem = {
  label: string;
  href: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** Small count shown on the right, e.g. pending approvals */
  badge?: string | number;
};

const roleCopy: Record<string, string> = {
  student: 'Student workspace',
  instructor: 'Instructor studio',
  admin: 'Admin console',
};

/**
 * App frame for the student, instructor and admin areas: a night sidebar on
 * desktop, a top bar + drawer on mobile, and a paper content column.
 * Purely presentational — pages keep their own auth checks and data loading.
 */
export default function DashboardShell({
  role,
  nav,
  userName,
  onLogout,
  children,
  contentClassName,
}: {
  role: 'student' | 'instructor' | 'admin';
  nav: DashboardNavItem[];
  userName?: string;
  onLogout?: () => void;
  children: ReactNode;
  contentClassName?: string;
}) {
  const pathname = usePathname();
  const { user } = useSession();
  const [drawer, setDrawer] = useState(false);
  const name = userName || user?.name || 'Your account';
  const handleLogout = onLogout ?? (() => defaultLogout());

  useEffect(() => setDrawer(false), [pathname]);

  // The longest nav href that prefixes the current path is the active one.
  const activeHref = nav
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  const sidebar = (layoutId: string) => (
    <div className="on-night relative flex h-full flex-col overflow-hidden bg-night text-bone">
      <div className="dot-grid-night pointer-events-none absolute inset-0 opacity-40" aria-hidden />
      <div className="relative flex h-[72px] items-center px-6">
        <Logo tone="night" />
      </div>

      <div className="relative px-6 pb-3 pt-4">
        <p className="eyebrow text-bone-muted">{roleCopy[role]}</p>
      </div>

      <nav className="relative flex-1 overflow-y-auto px-3" aria-label="Dashboard">
        <ul className="space-y-0.5">
          {nav.map((item) => {
            const active = item.href === activeHref;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] transition-colors duration-200',
                    active ? 'text-bone' : 'text-bone-muted hover:text-bone',
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId={layoutId}
                      className="absolute inset-0 rounded-xl border border-night-line bg-night-3"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    >
                      <span className="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r-full bg-brand-on-night" />
                    </motion.span>
                  )}
                  <item.icon className="relative h-[18px] w-[18px] shrink-0" strokeWidth={1.6} />
                  <span className="relative flex-1 truncate">{item.label}</span>
                  {item.badge !== undefined && item.badge !== 0 && item.badge !== '0' && (
                    <span className="relative rounded-full bg-brand px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none text-brand-fg">
                      {item.badge}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="mt-6 border-t border-night-line pt-4">
          <p className="eyebrow px-3 pb-2 text-bone-muted/70">Explore</p>
          <Link
            href="/courses"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] text-bone-muted transition-colors hover:text-bone"
          >
            <MagnifyingGlassIcon className="h-[18px] w-[18px]" strokeWidth={1.6} />
            Browse courses
          </Link>
          <Link
            href="/"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] text-bone-muted transition-colors hover:text-bone"
          >
            <ArrowLeftIcon className="h-[18px] w-[18px]" strokeWidth={1.6} />
            Back to site
          </Link>
        </div>
      </nav>

      <div className="relative m-3 rounded-2xl border border-night-line bg-night-2 p-3">
        <div className="flex items-center gap-3">
          <Avatar name={name} size="sm" tone="brand" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-bone">{name}</p>
            <p className="eyebrow text-[10px] text-bone-muted">{role}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Log out"
            title="Log out"
            className="rounded-full p-2 text-bone-muted transition-colors hover:bg-night-3 hover:text-bone"
          >
            <ArrowRightOnRectangleIcon className="h-[18px] w-[18px]" strokeWidth={1.6} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-paper">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] lg:block">{sidebar('dash-nav-desktop')}</aside>

      {/* Mobile top bar */}
      <div className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-line bg-paper/85 px-4 backdrop-blur-lg lg:hidden">
        <Logo />
        <button
          type="button"
          onClick={() => setDrawer(true)}
          aria-label="Open navigation"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-ink"
        >
          <Bars3Icon className="h-5 w-5" />
        </button>
      </div>

      {/* Mobile drawer */}
      <AnimatePresence>
        {drawer && (
          <div className="fixed inset-0 z-[65] lg:hidden">
            <motion.div
              className="absolute inset-0 bg-night/60"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawer(false)}
            />
            <motion.aside
              className="absolute inset-y-0 left-0 w-[86%] max-w-[300px]"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            >
              {sidebar('dash-nav-mobile')}
              <button
                type="button"
                onClick={() => setDrawer(false)}
                aria-label="Close navigation"
                className="absolute right-3 top-4 rounded-full p-2 text-bone-muted hover:bg-night-3 hover:text-bone"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <main className="lg:pl-[264px]">
        {/* Bottom padding keeps the last row clear of the floating tutor launcher. */}
        <div className={cn('mx-auto w-full max-w-[1240px] px-4 pb-28 pt-8 sm:px-6 lg:px-10 lg:pt-12', contentClassName)}>
          {children}
        </div>
      </main>
    </div>
  );
}
