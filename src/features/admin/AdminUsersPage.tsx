import { useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { UserStatus, type User } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { formatDate } from '@/lib/date';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/Button';
import { PlainTable, type Column } from '@/components/ui/DataTable';
import { SelectField, TextField } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { Pagination } from '@/components/ui/Pagination';
import { Panel } from '@/components/ui/Panel';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { pageCount, usePageState } from '@/components/ui/usePagination';
import { InviteUserDialog } from '@/features/admin/components/InviteUserDialog';
import { UserActions } from '@/features/admin/components/UserActions';
import { UserStatusText } from '@/features/admin/components/UserStatusText';
import { ROLE_LABELS, STATUS_LABELS, toOptions } from '@/features/admin/labels';

const STATUS_OPTIONS = [{ value: 'ALL', label: 'All statuses' }, ...toOptions(STATUS_LABELS)];

export function AdminUsersPage() {
  const actor = useAuthStore((s) => s.user);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const paging = usePageState();
  const [inviteOpen, setInviteOpen] = useState(false);

  const { data, isError, isPlaceholderData, refetch } = useQuery({
    queryKey: ['adminUsers', search, status, paging.page, paging.pageSize],
    queryFn: () =>
      apiClient.listAdminUsers({
        page: paging.page,
        limit: paging.pageSize,
        search,
        status,
        // Deleted accounts only show when that status is chosen.
        includeDeleted: status === UserStatus.DELETED,
      }),
    placeholderData: keepPreviousData,
  });

  if (isError) return <ErrorState title="Users didn’t load" onRetry={() => refetch()} />;
  if (!data) return <PageSkeleton label="Loading users" />;

  // Blocking, deleting or restoring under a filter can empty the last page, so step back to one with rows.
  const lastPage = pageCount(data.total, paging.pageSize);
  if (!isPlaceholderData && paging.page > lastPage) paging.setPage(lastPage);

  const joined = (u: User) => formatDate(u.createdAt, actor?.locale);
  const nameLink = (u: User) => (
    <Link
      to={`/admin/users/${u.id}`}
      className="break-words font-semibold text-accent-foreground hover:underline"
    >
      {u.name}
    </Link>
  );

  const columns: Column<User>[] = [
    {
      header: 'User',
      cell: (u) => (
        <>
          {nameLink(u)}
          <p className="break-all text-muted-foreground">{u.email}</p>
        </>
      ),
    },
    { header: 'Role', cell: (u) => u.roleKey && ROLE_LABELS[u.roleKey] },
    { header: 'Status', cell: (u) => <UserStatusText status={u.status} /> },
    { header: 'Joined', className: 'whitespace-nowrap text-muted-foreground', cell: joined },
    {
      header: 'Actions',
      hideHeader: true,
      className: 'w-px pl-6 text-right',
      cell: (u) => <UserActions user={u} />,
    },
  ];

  return (
    <div className="space-y-4 md:space-y-5">
      <PageHeader
        title="Users"
        description="Invite people and manage their accounts."
        action={
          <Button fullWidth="mobile" onClick={() => setInviteOpen(true)} icon={Plus}>
            Invite user
          </Button>
        }
      />
      <Panel>
        <div className="grid items-end gap-4 p-4 sm:grid-cols-[minmax(0,20rem)_12rem] sm:justify-start md:px-5">
          <TextField
            label="Search"
            type="search"
            icon={Search}
            placeholder="Name or email"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              paging.setPage(1);
            }}
          />
          <SelectField
            label="Status"
            options={STATUS_OPTIONS}
            value={status}
            onChange={(next) => {
              setStatus(next);
              paging.setPage(1);
            }}
          />
        </div>
        {data.items.length === 0 ? (
          <EmptyState
            title="No users match"
            description="Try another name or email, or show all statuses."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setSearch('');
                  setStatus('ALL');
                }}
              >
                Show all users
              </Button>
            }
          />
        ) : (
          <>
            <PlainTable
              label="Users"
              columns={columns}
              rows={data.items}
              rowKey={(u) => u.id}
              card={(u) => (
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 text-sm">
                    <span className="text-base">{nameLink(u)}</span>
                    <p className="break-all text-muted-foreground">{u.email}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3">
                      <span>{u.roleKey && ROLE_LABELS[u.roleKey]}</span>
                      <UserStatusText status={u.status} />
                    </p>
                    <p className="text-muted-foreground">Joined {joined(u)}</p>
                  </div>
                  <div className="shrink-0">
                    <UserActions user={u} />
                  </div>
                </div>
              )}
            />
            <Pagination {...paging} label="Users" total={data.total} />
          </>
        )}
      </Panel>

      <InviteUserDialog open={inviteOpen} onClose={() => setInviteOpen(false)} />
    </div>
  );
}
