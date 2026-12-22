'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  ArrowPathIcon,
  BookOpenIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { CourseCard } from '../../components/CourseCard';
import {
  Asterisk,
  Button,
  ButtonLink,
  EmptyState,
  Input,
  Notice,
  SegmentedTabs,
  Select,
  Skeleton,
  type SegmentedItem,
} from '../../components/ui';
import { cn } from '../../lib/cn';
import { CatalogHeader, type CatalogCount } from './CatalogHeader';
import { CourseGridSkeleton, GRID_CLASS } from './CatalogSkeleton';
import {
  ALL,
  DEFAULT_SORT,
  LEVELS,
  SORTS,
  categoryKey,
  collectCategories,
  matchesQuery,
  normalizeCourse,
  parseLevel,
  parseSort,
  sortCourses,
  type CatalogCourse,
} from './catalog-data';

type Status = 'loading' | 'ready' | 'error';

const SEARCH_DEBOUNCE_MS = 300;

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function metaFor(course: CatalogCourse) {
  if (course.lessonCount === 0) return course.quizCount > 0 ? 'Quiz' : 'Self-paced';
  const lessons = `${course.lessonCount} ${course.lessonCount === 1 ? 'lesson' : 'lessons'}`;
  return course.quizCount > 0 ? `${lessons} · Quiz` : lessons;
}

/**
 * Course catalogue: fetches approved courses and filters them client-side.
 * Filters live in the URL (?q=&category=&level=&sort=) so views can be shared
 * and deep-linked; must be rendered inside <Suspense> (useSearchParams).
 */
export function CourseCatalog() {
  const pathname = usePathname();
  const routerParams = useSearchParams().toString();

  // Filters read a local copy of the query string so a click re-renders in the same
  // commit (the router applies history changes in a transition, which made controlled
  // selects flick back). Outside changes (links, back/forward) are adopted here.
  const [paramString, setParamString] = useState(routerParams);
  const [seenRouterParams, setSeenRouterParams] = useState(routerParams);
  if (routerParams !== seenRouterParams) {
    setSeenRouterParams(routerParams);
    setParamString(routerParams);
  }
  const params = useMemo(() => new URLSearchParams(paramString), [paramString]);

  const urlQuery = params.get('q') ?? '';
  const urlCategory = (params.get('category') ?? '').trim();
  const activeCategory = urlCategory ? categoryKey(urlCategory) : ALL;
  const level = parseLevel(params.get('level'));
  const sort = parseSort(params.get('sort'));

  const [courses, setCourses] = useState<CatalogCourse[]>([]);
  const [status, setStatus] = useState<Status>('loading');
  const [query, setQuery] = useState(urlQuery);
  const searchRef = useRef<HTMLInputElement>(null);

  /* ── Data ─────────────────────────────────────────────── */

  const load = useCallback(async (signal?: AbortSignal) => {
    setStatus('loading');
    try {
      const res = await fetch('/auth/api/courses', { signal, cache: 'no-store' });
      const data: unknown = await res.json().catch(() => null);
      const list = data && typeof data === 'object' ? (data as { courses?: unknown }).courses : undefined;
      if (!res.ok || !Array.isArray(list)) throw new Error(`Course request failed (${res.status})`);
      setCourses(list.map(normalizeCourse).filter((c): c is CatalogCourse => c !== null));
      setStatus('ready');
    } catch {
      if (signal?.aborted) return;
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  /* ── URL state ────────────────────────────────────────── */

  // Latest intended query string, so quick successive updates don't drop each other.
  const latestParams = useRef(paramString);
  useEffect(() => {
    latestParams.current = paramString;
  }, [paramString]);

  // Native history API instead of router.replace: Next syncs useSearchParams from it
  // without a server round trip (router.replace refetched the page on every click).
  const replaceParams = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(latestParams.current);
      for (const [key, value] of Object.entries(patch)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      const qs = next.toString();
      latestParams.current = qs;
      setParamString(qs);
      window.history.replaceState(null, '', `${pathname}${qs ? `?${qs}` : ''}${window.location.hash}`);
    },
    [pathname],
  );

  // The search box filters instantly; the URL follows after a short pause.
  const writtenQuery = useRef(urlQuery);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (urlQuery === writtenQuery.current) return;
    // ?q changed from outside (a link, back/forward): adopt it.
    writtenQuery.current = urlQuery;
    clearTimeout(searchTimer.current);
    setQuery(urlQuery);
  }, [urlQuery]);

  useEffect(() => () => clearTimeout(searchTimer.current), []);

  const updateQuery = (value: string) => {
    setQuery(value);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      const next = value.trim();
      if (next === writtenQuery.current) return;
      writtenQuery.current = next;
      replaceParams({ q: next || null });
    }, SEARCH_DEBOUNCE_MS);
  };

  const clearFilters = () => {
    clearTimeout(searchTimer.current);
    setQuery('');
    writtenQuery.current = '';
    replaceParams({ q: null, category: null, level: null });
  };

  // "/" focuses the search box from anywhere on the page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /* ── Derived ──────────────────────────────────────────── */

  const categories = useMemo(() => collectCategories(courses), [courses]);

  const tabs = useMemo(() => {
    const items: SegmentedItem<string>[] = [{ value: ALL, label: 'All', count: courses.length }];
    for (const c of categories) items.push({ value: c.key, label: c.label, count: c.count });
    // Keep a deep-linked category visible even when no course uses it.
    if (activeCategory !== ALL && !categories.some((c) => c.key === activeCategory)) {
      items.push({ value: activeCategory, label: urlCategory, count: 0 });
    }
    return items;
  }, [courses.length, categories, activeCategory, urlCategory]);

  const results = useMemo(() => {
    const filtered = courses.filter(
      (c) =>
        (activeCategory === ALL || c.categoryKey === activeCategory) &&
        (level === 'all' || c.levelKey === level) &&
        matchesQuery(c, query),
    );
    return sortCourses(filtered, sort);
  }, [courses, activeCategory, level, query, sort]);

  const trimmedQuery = query.trim();
  const hasFilters = trimmedQuery !== '' || activeCategory !== ALL || level !== 'all';
  const activeCategoryLabel = tabs.find((t) => t.value === activeCategory)?.label;

  const count: CatalogCount =
    status === 'ready' ? { shown: results.length, total: courses.length, filtered: hasFilters } : status;

  const selectCategory = (value: string) => {
    const label = categories.find((c) => c.key === value)?.label;
    replaceParams({ category: value === ALL ? null : (label ?? value) });
  };

  // On narrow screens the subject tabs scroll sideways; keep the active one in view.
  const tabsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = tabsRef.current?.querySelector<HTMLElement>('[role="tablist"]');
    const tab = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!list || !tab) return;
    const listBox = list.getBoundingClientRect();
    const tabBox = tab.getBoundingClientRect();
    if (tabBox.left < listBox.left) list.scrollBy({ left: tabBox.left - listBox.left - 12, behavior: 'smooth' });
    else if (tabBox.right > listBox.right) list.scrollBy({ left: tabBox.right - listBox.right + 12, behavior: 'smooth' });
  }, [activeCategory, status]);

  /* ── Render ───────────────────────────────────────────── */

  return (
    <>
      <CatalogHeader count={count} />

      <div role="search" aria-label="Course filters" className="mt-12 sm:mt-16">
        <div
          className={cn(
            'overflow-hidden rounded-2xl border border-line bg-card transition-[border-color,box-shadow] duration-200',
            'hover:border-line-strong focus-within:border-ink focus-within:ring-4 focus-within:ring-ink/8',
            'md:flex md:items-stretch',
          )}
        >
          <div className="min-w-0 flex-1">
            <label htmlFor="catalog-search" className="sr-only">
              Search courses
            </label>
            <Input
              id="catalog-search"
              ref={searchRef}
              type="text"
              role="searchbox"
              enterKeyHint="search"
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(e) => updateQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && query) {
                  e.preventDefault();
                  updateQuery('');
                }
              }}
              placeholder="Search by title, topic or instructor"
              leading={<MagnifyingGlassIcon strokeWidth={1.8} />}
              trailing={
                query ? (
                  <button
                    type="button"
                    onClick={() => {
                      updateQuery('');
                      searchRef.current?.focus();
                    }}
                    aria-label="Clear search"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-paper-2 hover:text-ink"
                  >
                    <XMarkIcon className="h-4 w-4" strokeWidth={1.8} />
                  </button>
                ) : (
                  <kbd
                    aria-hidden
                    className="pointer-events-none mr-2 hidden h-6 min-w-6 items-center justify-center rounded-md border border-line bg-paper px-1.5 font-mono text-[11px] text-muted md:inline-flex"
                  >
                    /
                  </kbd>
                )
              }
              className="h-14 rounded-2xl border-0 bg-transparent pl-11 shadow-none hover:border-transparent focus:ring-0"
            />
          </div>

          <div className="grid grid-cols-2 border-t border-line md:flex md:border-l md:border-t-0">
            <BarSelect
              id="catalog-level"
              label="Level"
              value={level}
              onChange={(v) => replaceParams({ level: v === 'all' ? null : v })}
              className="border-r border-line md:w-44 lg:w-[13.5rem]"
            >
              <option value="all">All levels</option>
              {LEVELS.map((l) => (
                <option key={l} value={l}>
                  {capitalize(l)}
                </option>
              ))}
            </BarSelect>
            <BarSelect
              id="catalog-sort"
              label="Sort"
              value={sort}
              onChange={(v) => replaceParams({ sort: v === DEFAULT_SORT ? null : v })}
              className="md:w-48 lg:w-[14.5rem]"
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </BarSelect>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {status === 'loading' ? (
            <Skeleton className="h-11 w-full max-w-xl rounded-full" />
          ) : (
            <div ref={tabsRef} className="flex min-w-0">
              <SegmentedTabs
                items={tabs}
                value={activeCategory}
                onChange={selectCategory}
                ariaLabel="Filter by subject"
              />
            </div>
          )}
          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              leading={<XMarkIcon className="h-4 w-4" strokeWidth={1.8} />}
              className="self-start sm:self-auto"
            >
              Clear filters
            </Button>
          )}
        </div>
      </div>

      <section aria-labelledby="catalog-results-title" className="mt-8 sm:mt-10">
        <h2 id="catalog-results-title" className="sr-only">
          Courses
        </h2>
        {status === 'loading' ? (
          <CourseGridSkeleton />
        ) : status === 'error' ? (
          <div className="flex max-w-2xl flex-col items-start gap-4 py-6">
            <Notice tone="danger" title="We couldn't load the catalogue" className="w-full">
              The course list didn&apos;t come through. Check your connection, then try again.
            </Notice>
            <Button
              variant="outline"
              onClick={() => load()}
              leading={<ArrowPathIcon className="h-4 w-4" strokeWidth={1.8} />}
            >
              Try again
            </Button>
          </div>
        ) : courses.length === 0 ? (
          <EmptyState
            icon={BookOpenIcon}
            title={
              <>
                The shelves are <em>almost</em> ready
              </>
            }
            description="No courses have been published yet. Check back soon — or be the first to teach one."
            action={
              <ButtonLink href="/auth/signup" variant="outline">
                Become an instructor
              </ButtonLink>
            }
          />
        ) : results.length === 0 ? (
          <EmptyState
            icon={MagnifyingGlassIcon}
            title={
              <>
                Nothing on <em>this</em> shelf
              </>
            }
            description={
              <>
                No courses match
                {trimmedQuery && <> &ldquo;{trimmedQuery}&rdquo;</>}
                {activeCategory !== ALL && activeCategoryLabel && <> in {activeCategoryLabel}</>}
                {level !== 'all' && <> at {level} level</>}. Try a broader search, or clear the filters to see all{' '}
                {courses.length} {courses.length === 1 ? 'course' : 'courses'}.
              </>
            }
            action={
              <Button onClick={clearFilters} leading={<XMarkIcon className="h-4 w-4" strokeWidth={1.8} />}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <>
            <ul className={GRID_CLASS}>
              {results.map((course, i) => (
                <li
                  key={course._id}
                  className="animate-fade-up motion-reduce:animate-none"
                  style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}
                >
                  <CourseCard course={course} index={i + 1} meta={metaFor(course)} priority={i < 3} />
                </li>
              ))}
            </ul>

            <div className="mt-16 flex items-center gap-4 text-muted">
              <span aria-hidden className="h-px flex-1 bg-line" />
              {hasFilters ? (
                <p className="eyebrow flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-center">
                  <span>
                    {results.length} of {courses.length} shown
                  </span>
                  <span aria-hidden>·</span>
                  <button type="button" onClick={clearFilters} className="link-underline text-ink">
                    See all courses
                  </button>
                </p>
              ) : (
                <p className="eyebrow flex items-center gap-2">
                  <Asterisk className="h-3 w-3" />
                  End of catalogue
                </p>
              )}
              <span aria-hidden className="h-px flex-1 bg-line" />
            </div>
          </>
        )}
      </section>
    </>
  );
}

/** Native select styled to sit inside the filter bar, with an inline mono label. */
function BarSelect({
  id,
  label,
  value,
  onChange,
  className,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        'flex min-w-0 items-center gap-2 pl-4 transition-colors duration-200 hover:bg-paper-2/50 has-[:focus-visible]:bg-paper-2',
        className,
      )}
    >
      <label htmlFor={id} className="eyebrow shrink-0 text-muted max-lg:sr-only">
        {label}
      </label>
      <div className="min-w-0 flex-1">
        <Select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-14 rounded-2xl border-0 bg-transparent pl-1 font-medium shadow-none hover:border-transparent focus:ring-0 max-lg:pl-0"
        >
          {children}
        </Select>
      </div>
    </div>
  );
}
