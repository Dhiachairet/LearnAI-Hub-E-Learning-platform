'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AcademicCapIcon,
  ArrowPathIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  ShieldCheckIcon,
  UserGroupIcon,
  UsersIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import DashboardShell from '@/app/components/DashboardShell';
import { adminNav } from '@/app/components/dashboard-nav';
import {
  Button,
  EmptyState,
  Input,
  Notice,
  PageHeader,
  PageLoader,
  Panel,
  SegmentedTabs,
  StatStrip,
  type SegmentedItem,
  type StatItem,
} from '@/app/components/ui';
import { dashboardPathFor, getSessionUser, logout } from '@/app/lib/session';
import { DeleteUserModal } from './_components/DeleteUserModal';
import { UserFormModal } from './_components/UserFormModal';
import { UsersTable, UsersTableSkeleton } from './_components/UsersTable';
import {
  ApiError,
  adminRequest,
  isRoleFilter,
  isUserRole,
  plural,
  type AdminUser,
  type RoleFilter,
  type UserFormValues,
  type UserStats,
} from './_components/types';

const API = '/dashboard/admin/api/users';
const PAGE_SIZE = 10;
const SIGN_IN = '/auth/signin?next=/dashboard/admin/users';

const FILTER_NOUN: Record<RoleFilter, string> = {
  all: 'users',
  student: 'students',
  instructor: 'instructors',
  admin: 'admins',
  none: 'accounts without a role',
};

const FILTERS: SegmentedItem<RoleFilter>[] = [
  { value: 'all', label: 'All' },
  { value: 'student', label: 'Students' },
  { value: 'instructor', label: 'Instructors' },
  { value: 'admin', label: 'Admins' },
];
// Shown only while someone still has to pick a role (or it's the active filter).
const NO_ROLE_FILTER: SegmentedItem<RoleFilter> = { value: 'none', label: 'No role' };

type UsersResponse = { users: AdminUser[]; stats: UserStats; pendingApprovals?: number };
type Flash = { tone: 'success' | 'danger'; text: string };

// AdminUsers reads ?role= with useSearchParams, which needs a Suspense boundary.
export default function AdminUsersPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-paper">
          <PageLoader label="Loading users" />
        </div>
      }
    >
      <AdminUsers />
    </Suspense>
  );
}

function AdminUsers() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [me, setMe] = useState<{ id: string; name: string } | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  // 403 on load means the token is no longer an admin's: retrying won't help.
  const [accessRevoked, setAccessRevoked] = useState(false);

  // The role tab mirrors ?role= so links like ?role=instructor open filtered.
  const urlRoleParam = searchParams.get('role');
  const urlRole: RoleFilter = isRoleFilter(urlRoleParam) ? urlRoleParam : 'all';
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>(urlRole);
  const [syncedUrlRole, setSyncedUrlRole] = useState<RoleFilter>(urlRole);
  const [page, setPage] = useState(1);

  // Follow URL changes made outside this page (sidebar link, back/forward).
  if (urlRole !== syncedUrlRole) {
    setSyncedUrlRole(urlRole);
    setRoleFilter(urlRole);
    setPage(1);
  }

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminUser | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);

  const [flash, setFlash] = useState<Flash | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showFlash = useCallback((next: Flash) => {
    if (flashTimer.current) clearTimeout(flashTimer.current);
    setFlash(next);
    flashTimer.current = setTimeout(() => setFlash(null), 5000);
  }, []);

  useEffect(
    () => () => {
      if (flashTimer.current) clearTimeout(flashTimer.current);
    },
    [],
  );

  /** Sends the user away on auth failures; returns true when it did. */
  const handleAuthError = useCallback((err: unknown) => {
    if (err instanceof ApiError && err.status === 401) {
      logout(SIGN_IN);
      return true;
    }
    return false;
  }, []);

  const fetchUsers = useCallback(
    async ({ quiet = false }: { quiet?: boolean } = {}) => {
      if (!quiet) setLoading(true);
      try {
        const data = await adminRequest<UsersResponse>(API);
        setUsers(Array.isArray(data.users) ? data.users : []);
        setStats(data.stats ?? null);
        setPendingCount(data.pendingApprovals ?? 0);
        setLoadError(null);
        setAccessRevoked(false);
      } catch (err) {
        if (handleAuthError(err)) return;
        setAccessRevoked(err instanceof ApiError && err.status === 403);
        setLoadError(err instanceof Error ? err.message : 'Could not load users.');
      } finally {
        setLoading(false);
      }
    },
    [handleAuthError],
  );

  useEffect(() => {
    const user = getSessionUser();
    if (!user) {
      router.replace(SIGN_IN);
      return;
    }
    if (user.role !== 'admin') {
      router.replace(dashboardPathFor(user.role));
      return;
    }
    setMe({ id: user.id.toLowerCase(), name: user.name ?? '' });
    fetchUsers();
  }, [fetchUsers, router]);

  const changeFilter = (value: RoleFilter) => {
    setRoleFilter(value);
    setPage(1);
    const url = new URL(window.location.href);
    if (value === 'all') url.searchParams.delete('role');
    else url.searchParams.set('role', value);
    window.history.replaceState(window.history.state, '', url.pathname + url.search);
  };

  const changeQuery = (value: string) => {
    setQuery(value);
    setPage(1);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((user) => {
      if (roleFilter === 'none') {
        if (isUserRole(user.role)) return false;
      } else if (roleFilter !== 'all' && user.role !== roleFilter) {
        return false;
      }
      if (!q) return true;
      return user.name.toLowerCase().includes(q) || user.email.toLowerCase().includes(q);
    });
  }, [users, query, roleFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const firstIndex = (currentPage - 1) * PAGE_SIZE;
  const pageUsers = filtered.slice(firstIndex, firstIndex + PAGE_SIZE);

  // ── Mutations ────────────────────────────────────────────────────────────
  // Errors are rethrown so the dialog that started the request can show them.

  const createUser = async (values: UserFormValues) => {
    try {
      await adminRequest(API, { method: 'POST', body: JSON.stringify(values) });
    } catch (err) {
      if (handleAuthError(err)) return;
      throw err;
    }
    setCreateOpen(false);
    showFlash({ tone: 'success', text: `Account created for ${values.name}.` });
    fetchUsers({ quiet: true });
  };

  const updateUser = async (values: UserFormValues) => {
    if (!editTarget) return;
    // Only send what changed, so an untouched legacy email or a missing role
    // never blocks an unrelated edit.
    const changes: Partial<Pick<UserFormValues, 'name' | 'email' | 'role'>> = {};
    if (values.name !== editTarget.name) changes.name = values.name;
    if (values.email.toLowerCase() !== editTarget.email.toLowerCase()) changes.email = values.email;
    if (values.role && values.role !== editTarget.role) changes.role = values.role;
    if (Object.keys(changes).length === 0) {
      setEditOpen(false);
      return;
    }
    try {
      await adminRequest(API, {
        method: 'PUT',
        body: JSON.stringify({ id: editTarget._id, ...changes }),
      });
    } catch (err) {
      if (handleAuthError(err)) return;
      throw err;
    }
    setEditOpen(false);
    showFlash({ tone: 'success', text: `Saved changes to ${values.name}.` });
    fetchUsers({ quiet: true });
  };

  const deleteUser = async (user: AdminUser) => {
    try {
      await adminRequest(`${API}?id=${encodeURIComponent(user._id)}`, { method: 'DELETE' });
    } catch (err) {
      if (handleAuthError(err)) return;
      throw err;
    }
    setDeleteOpen(false);
    showFlash({ tone: 'success', text: `${user.name || user.email} was deleted.` });
    fetchUsers({ quiet: true });
  };

  const openEdit = (user: AdminUser) => {
    setEditTarget(user);
    setEditOpen(true);
  };

  const openDelete = (user: AdminUser) => {
    if (user._id === me?.id) return;
    setDeleteTarget(user);
    setDeleteOpen(true);
  };

  // ── Render ───────────────────────────────────────────────────────────────

  const placeholder = <span className="skeleton inline-block h-[0.8em] w-14 rounded-md align-middle" aria-hidden />;
  const statItems: StatItem[] = [
    {
      label: 'All users',
      icon: UsersIcon,
      value: stats ? stats.totalUsers.toLocaleString('en-US') : placeholder,
      hint: stats && stats.unassigned > 0 ? `${plural(stats.unassigned, 'account')} without a role yet` : undefined,
    },
    { label: 'Students', icon: AcademicCapIcon, value: stats ? stats.students.toLocaleString('en-US') : placeholder },
    { label: 'Instructors', icon: UserGroupIcon, value: stats ? stats.instructors.toLocaleString('en-US') : placeholder },
    { label: 'Admins', icon: ShieldCheckIcon, value: stats ? stats.admins.toLocaleString('en-US') : placeholder },
  ];

  const hasFilters = query.trim() !== '' || roleFilter !== 'all';
  const noun = FILTER_NOUN[roleFilter];
  const filterItems =
    roleFilter === 'none' || (stats?.unassigned ?? 0) > 0 ? [...FILTERS, NO_ROLE_FILTER] : FILTERS;

  return (
    <DashboardShell role="admin" nav={adminNav(pendingCount)} userName={me?.name || undefined}>
      <div className="space-y-8">
        <PageHeader
          eyebrow="People"
          title={
            <>
              Users &amp; <em>roles</em>
            </>
          }
          description="Create accounts, change what people can access, and remove accounts that are no longer needed."
          actions={
            <Button variant="accent" onClick={() => setCreateOpen(true)} leading={<PlusIcon className="h-4 w-4" strokeWidth={2} />}>
              Add user
            </Button>
          }
        />

        {flash && (
          <Notice tone={flash.tone} onDismiss={() => setFlash(null)}>
            {flash.text}
          </Notice>
        )}

        {loadError && (
          <Notice tone="danger" title="Users didn't load">
            <p>{loadError}</p>
            {accessRevoked ? (
              <Button variant="outline" size="sm" className="mt-3" onClick={() => logout(SIGN_IN)}>
                Sign in again
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                loading={loading}
                onClick={() => fetchUsers()}
                leading={<ArrowPathIcon className="h-4 w-4" strokeWidth={1.8} />}
              >
                Try again
              </Button>
            )}
          </Notice>
        )}

        {!(loadError && !stats) && <StatStrip items={statItems} />}

        <section aria-label="User directory" className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <SegmentedTabs items={filterItems} value={roleFilter} onChange={changeFilter} ariaLabel="Filter by role" />
            <div className="w-full md:w-72">
              <Input
                type="search"
                aria-label="Search users by name or email"
                placeholder="Search name or email"
                // the clear button below replaces the browser's own
                className="[&::-webkit-search-cancel-button]:appearance-none"
                value={query}
                onChange={(e) => changeQuery(e.target.value)}
                leading={<MagnifyingGlassIcon strokeWidth={1.7} />}
                trailing={
                  query ? (
                    <button
                      type="button"
                      onClick={() => changeQuery('')}
                      aria-label="Clear search"
                      className="rounded-full p-1.5 text-muted transition-colors hover:bg-paper-2 hover:text-ink"
                    >
                      <XMarkIcon className="h-4 w-4" />
                    </button>
                  ) : undefined
                }
              />
            </div>
          </div>

          <Panel padded={false} className="overflow-hidden">
            {loading && users.length === 0 ? (
              <UsersTableSkeleton />
            ) : loadError && users.length === 0 ? (
              <div className="p-5 sm:p-6">
                <EmptyState
                  compact
                  icon={UsersIcon}
                  title="Nothing to show"
                  description="The user list couldn't be loaded. Try again in a moment."
                />
              </div>
            ) : users.length === 0 ? (
              <div className="p-5 sm:p-6">
                <EmptyState
                  icon={UsersIcon}
                  title="No users yet"
                  description="Create the first account, or share the sign-up page with your learners."
                  action={
                    <Button variant="primary" onClick={() => setCreateOpen(true)} leading={<PlusIcon className="h-4 w-4" />}>
                      Add user
                    </Button>
                  }
                />
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-5 sm:p-6">
                <EmptyState
                  compact
                  icon={MagnifyingGlassIcon}
                  title="No matches"
                  description={
                    query.trim() ? `No ${noun} match “${query.trim()}”.` : `There are no ${noun} yet.`
                  }
                  action={
                    hasFilters ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          changeQuery('');
                          changeFilter('all');
                        }}
                      >
                        Clear filters
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              <>
                <UsersTable users={pageUsers} selfId={me?.id} onEdit={openEdit} onDelete={openDelete} />

                <div className="flex flex-col gap-3 border-t border-line px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between md:px-6">
                  <p className="font-mono text-xs tabular-nums text-muted" aria-live="polite">
                    {firstIndex + 1}–{firstIndex + pageUsers.length} of {plural(filtered.length, 'user')}
                  </p>
                  {totalPages > 1 && (
                    <nav aria-label="Pagination" className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setPage(currentPage - 1)}
                        disabled={currentPage === 1}
                        aria-label="Previous page"
                      >
                        <ChevronLeftIcon className="h-4 w-4" strokeWidth={1.8} />
                      </Button>
                      {pageList(currentPage, totalPages).map((item, i) =>
                        item === 'gap' ? (
                          <span key={`gap-${i}`} className="px-1 font-mono text-xs text-faint">
                            …
                          </span>
                        ) : (
                          <Button
                            key={item}
                            variant={item === currentPage ? 'primary' : 'ghost'}
                            size="icon-sm"
                            onClick={() => setPage(item)}
                            aria-label={`Page ${item}`}
                            aria-current={item === currentPage ? 'page' : undefined}
                            className="font-mono text-xs tabular-nums"
                          >
                            {item}
                          </Button>
                        ),
                      )}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setPage(currentPage + 1)}
                        disabled={currentPage === totalPages}
                        aria-label="Next page"
                      >
                        <ChevronRightIcon className="h-4 w-4" strokeWidth={1.8} />
                      </Button>
                    </nav>
                  )}
                </div>
              </>
            )}
          </Panel>
        </section>
      </div>

      <UserFormModal open={createOpen} mode="create" onClose={() => setCreateOpen(false)} onSubmit={createUser} />
      <UserFormModal
        open={editOpen}
        mode="edit"
        user={editTarget}
        isSelf={editTarget?._id === me?.id}
        onClose={() => setEditOpen(false)}
        onSubmit={updateUser}
      />
      <DeleteUserModal
        open={deleteOpen}
        user={deleteTarget}
        onClose={() => setDeleteOpen(false)}
        onConfirm={deleteUser}
      />
    </DashboardShell>
  );
}

/** Page numbers with gaps: 1 … 4 5 6 … 12 */
function pageList(current: number, total: number): Array<number | 'gap'> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: Array<number | 'gap'> = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push('gap');
    out.push(p);
  });
  return out;
}
