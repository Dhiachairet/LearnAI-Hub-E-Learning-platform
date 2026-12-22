'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowRightOnRectangleIcon,
  Bars3Icon,
  Squares2X2Icon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { cn } from '../lib/cn';
import { dashboardPathFor, logout, useSession } from '../lib/session';
import { Avatar, ButtonLink, Logo } from './ui';

const links = [
  { label: 'Courses', href: '/courses' },
  { label: 'How it works', href: '/#how-it-works' },
  { label: 'AI tutor', href: '/#ai-tutor' },
  { label: 'About', href: '/#about' },
];

const roleLabel: Record<string, string> = {
  student: 'Student',
  instructor: 'Instructor',
  admin: 'Admin',
};

/**
 * Floating pill navigation. Pages that use it should leave ~7rem of top
 * space (e.g. `pt-28`) unless they start with a full-bleed hero.
 */
export default function Navbar() {
  const pathname = usePathname();
  const { user, ready } = useSession();
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [pastHero, setPastHero] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
      setPastHero(window.scrollY > window.innerHeight * 0.75);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [menuOpen]);

  const hasRole = Boolean(user?.role) && !user?.needsRoleSelection;
  const dashboardHref = dashboardPathFor(user?.role);
  const isActive = (href: string) => !href.includes('#') && pathname.startsWith(href);
  // The home page opens on a night hero: use the dark pill until it scrolls away.
  const night = pathname === '/' && !pastHero && !open;

  return (
    <header className="fixed inset-x-0 top-3 z-50 px-3 sm:top-4">
      <nav
        aria-label="Main"
        className={cn(
          'mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 rounded-full border pl-4 pr-2 transition-[background-color,border-color,box-shadow] duration-300 sm:pl-5',
          night
            ? 'on-night border-night-line bg-night-2/75 backdrop-blur-xl'
            : scrolled || open
              ? 'border-line bg-card/90 shadow-[0_12px_40px_-20px_rgb(20_42_79/0.35)] backdrop-blur-xl'
              : 'border-line/80 bg-card/75 backdrop-blur-lg',
        )}
      >
        <Logo tone={night ? 'night' : 'paper'} />

        <ul className="hidden items-center gap-1 md:flex">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className={cn(
                  'rounded-full px-3.5 py-2 text-sm transition-colors',
                  night
                    ? 'text-bone-muted hover:text-bone'
                    : isActive(link.href)
                      ? 'bg-paper-2 text-ink'
                      : 'text-muted hover:text-ink',
                )}
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-1.5">
          {!ready ? (
            <span className="h-9 w-28" aria-hidden />
          ) : user ? (
            <>
              {hasRole ? (
                <ButtonLink href={dashboardHref} size="sm" variant={night ? 'night' : 'primary'} className="hidden sm:inline-flex" leading={<Squares2X2Icon className="h-4 w-4" />}>
                  Dashboard
                </ButtonLink>
              ) : (
                <ButtonLink href="/auth/select-role" size="sm" variant="accent" className="hidden sm:inline-flex">
                  Choose your role
                </ButtonLink>
              )}
              <div className="relative hidden md:block" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  aria-label="Account menu"
                  className="rounded-full p-0.5 transition-shadow hover:ring-2 hover:ring-line"
                >
                  <Avatar name={user.name} size="sm" tone="brand" />
                </button>
                <AnimatePresence>
                  {menuOpen && (
                    <motion.div
                      role="menu"
                      initial={{ opacity: 0, y: -6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.98 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute right-0 top-12 w-64 origin-top-right overflow-hidden rounded-2xl border border-line bg-card shadow-[0_24px_60px_-24px_rgb(20_42_79/0.4)]"
                    >
                      <div className="border-b border-line px-4 py-3.5">
                        <p className="truncate text-sm font-semibold text-ink">{user.name || 'Your account'}</p>
                        {user.email && <p className="truncate text-xs text-muted">{user.email}</p>}
                        {user.role && <p className="eyebrow mt-2 text-brand-ink">{roleLabel[user.role] ?? user.role}</p>}
                      </div>
                      <div className="p-1.5">
                        {hasRole && (
                          <Link role="menuitem" href={dashboardHref} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-ink-2 hover:bg-paper-2 hover:text-ink">
                            <Squares2X2Icon className="h-4 w-4" /> Dashboard
                          </Link>
                        )}
                        <button
                          role="menuitem"
                          type="button"
                          onClick={() => logout()}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-ink-2 hover:bg-paper-2 hover:text-ink"
                        >
                          <ArrowRightOnRectangleIcon className="h-4 w-4" /> Log out
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </>
          ) : (
            <>
              <ButtonLink href="/auth/signin" variant={night ? 'night-outline' : 'ghost'} size="sm" className={cn('hidden sm:inline-flex', night && 'border-transparent')}>
                Log in
              </ButtonLink>
              <ButtonLink href="/auth/signup" size="sm" variant={night ? 'accent' : 'primary'} className="hidden sm:inline-flex">
                Get started
              </ButtonLink>
            </>
          )}

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
            className={cn(
              'flex h-10 w-10 items-center justify-center rounded-full md:hidden',
              night ? 'text-bone hover:bg-night-3' : 'text-ink hover:bg-paper-2',
            )}
          >
            {open ? <XMarkIcon className="h-5 w-5" /> : <Bars3Icon className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-nav"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className="mx-auto mt-2 max-w-6xl overflow-hidden rounded-3xl border border-line bg-card p-2 shadow-[0_24px_60px_-24px_rgb(20_42_79/0.4)] md:hidden"
          >
            <ul className="flex flex-col">
              {links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      'flex items-center justify-between rounded-2xl px-4 py-3 text-[15px]',
                      isActive(link.href) ? 'bg-paper-2 text-ink' : 'text-ink-2 hover:bg-paper-2',
                    )}
                  >
                    {link.label}
                    <span className="eyebrow text-faint">→</span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-2 border-t border-line p-2 pt-3">
              {user ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-3 px-2 pb-2">
                    <Avatar name={user.name} size="sm" tone="brand" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{user.name || 'Your account'}</p>
                      {user.role && <p className="eyebrow text-muted">{roleLabel[user.role] ?? user.role}</p>}
                    </div>
                  </div>
                  {hasRole ? (
                    <ButtonLink href={dashboardHref} className="w-full" onClick={() => setOpen(false)}>
                      Go to dashboard
                    </ButtonLink>
                  ) : (
                    <ButtonLink href="/auth/select-role" variant="accent" className="w-full" onClick={() => setOpen(false)}>
                      Choose your role
                    </ButtonLink>
                  )}
                  <button
                    type="button"
                    onClick={() => logout()}
                    className="h-10 w-full rounded-full border border-line text-sm text-ink-2 hover:border-ink"
                  >
                    Log out
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <ButtonLink href="/auth/signin" variant="outline" onClick={() => setOpen(false)}>
                    Log in
                  </ButtonLink>
                  <ButtonLink href="/auth/signup" onClick={() => setOpen(false)}>
                    Get started
                  </ButtonLink>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
