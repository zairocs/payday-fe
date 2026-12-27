import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import { formatMoney } from '@/domain';
import { amountOnly } from '@/lib/amount';
import { apiClient } from '@/lib/api/client';
import { formatDate } from '@/lib/date';
import { roundPercent } from '@/lib/split';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import { Avatar } from '@/components/shared/Avatar';
import { Card } from '@/components/ui/card';
import { PlainTable, type Column } from '@/components/shared/DataTable';
import { Money } from '@/components/shared/Money';
import {
  PanelSkeleton,
  RowsSkeleton,
  SkeletonPage,
  StatStripSkeleton,
} from '@/components/shared/PageSkeleton';
import { Panel } from '@/components/shared/Panel';
import { StatStrip } from '@/components/shared/StatStrip';
import { EmptyState, ErrorState } from '@/components/shared/States';
import { AuditTable } from '@/features/admin/components/AuditTable';
import { BackLink } from '@/features/admin/components/BackLink';
import { UserActions } from '@/features/admin/components/UserActions';
import { UserStatusText } from '@/features/admin/components/UserStatusText';
import { ROLE_LABELS, TIMESTAMP } from '@/features/admin/labels';
import { PaydaySplit } from '@/features/dashboard/components/PaydaySplit';
import type { BucketSummary } from '@/features/dashboard/summary';

const total = (buckets: BucketSummary[], key: 'allocatedMinor' | 'spentMinor' | 'remainingMinor') =>
  buckets.reduce((sum, b) => sum + b[key], 0);

export function AdminUserDetailPage() {
  const { userId } = useParams<{ userId: string }>();
  const actor = useAuthStore((s) => s.user);
  const { data, isError, refetch } = useQuery({
    queryKey: ['adminUserDetail', userId],
    queryFn: () => apiClient.getAdminUserDetail(userId!),
    enabled: Boolean(userId),
    // Their budget can change at any time, so check again on every visit.
    staleTime: 0,
  });

  if (isError) return <ErrorState title="This user didn’t load" onRetry={() => refetch()} />;
  if (!data)
    return (
      <SkeletonPage label="Loading user">
        <Card>
          <RowsSkeleton rows={1} />
        </Card>
        <StatStripSkeleton count={4} />
        <div className="grid items-start gap-4 md:gap-5 xl:grid-cols-12">
          <div className="min-w-0 space-y-4 md:space-y-5 xl:col-span-8">
            <PanelSkeleton rows={1} />
            <PanelSkeleton rows={7} />
          </div>
          <PanelSkeleton rows={4} className="xl:col-span-4" />
        </div>
        <PanelSkeleton rows={4} />
      </SkeletonPage>
    );

  const { user, month, buckets, counts, activity } = data;
  const locale = actor?.locale ?? 'en-US';
  const currency = month?.currency ?? user.currency;
  const spend = buckets.filter((b) => !b.locked);
  const locked = buckets.filter((b) => b.locked);
  const digits = (minor: number) => (month ? amountOnly(minor, currency, locale) : '–');
  const amount = (minor: number) => (
    <Money amountMinor={minor} currency={currency} locale={locale} />
  );

  const details: Array<[string, React.ReactNode]> = [
    ['Status', <UserStatusText key="status" status={user.status} />],
    ['Role', user.roleKey && ROLE_LABELS[user.roleKey]],
    ['Joined', formatDate(user.createdAt, locale)],
    [
      'Last sign-in',
      user.lastLoginAt ? `${formatDate(user.lastLoginAt, locale, TIMESTAMP)} UTC` : 'Never',
    ],
    ['Expenses', counts.expenses],
    ['Loans', counts.loans],
    ['Sinking funds', counts.sinkingFunds],
  ];

  const left = (b: BucketSummary) => (
    <span className={cn('font-semibold', b.remainingMinor < 0 && 'text-destructive')}>
      {digits(b.remainingMinor)}
    </span>
  );
  const type = (b: BucketSummary) =>
    b.locked ? (
      <span className="inline-flex items-center gap-1.5 align-bottom">
        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
        Locked
      </span>
    ) : (
      'To spend'
    );
  const columns: Column<BucketSummary>[] = [
    { header: 'Bucket', cell: (b) => <span className="font-medium">{b.name}</span> },
    { header: 'Type', className: 'text-muted-foreground', cell: type },
    { header: 'Share', numeric: true, cell: (b) => `${roundPercent(b.percentage)}%` },
    { header: 'Budget', numeric: true, cell: (b) => digits(b.allocatedMinor) },
    { header: 'Spent', numeric: true, cell: (b) => digits(b.spentMinor) },
    { header: 'Left', numeric: true, cell: left },
  ];

  return (
    <div className="space-y-4 md:space-y-5">
      <BackLink to="/admin/users">All users</BackLink>
      <Card className="flex flex-wrap items-center justify-between gap-4 p-4 md:p-5">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar name={user.name} size="lg" />
          <div className="min-w-0">
            <h1 className="break-words text-xl font-semibold tracking-tight">{user.name}</h1>
            <p className="break-all text-sm text-muted-foreground">{user.email}</p>
          </div>
        </div>
        <UserActions user={user} hideView />
      </Card>

      {month && (
        <StatStrip
          label="This month"
          stats={[
            { label: 'Salary', value: amount(month.incomeMinor) },
            { label: 'Set aside', value: amount(total(locked, 'allocatedMinor')) },
            { label: 'Spent', value: amount(total(buckets, 'spentMinor')) },
            { label: 'Safe to spend', value: amount(total(spend, 'remainingMinor')) },
          ]}
        />
      )}

      <div className="grid items-start gap-4 md:gap-5 xl:grid-cols-12">
        <div className="min-w-0 space-y-4 md:space-y-5 xl:col-span-8">
          <Panel
            title="How their salary is split"
            description={
              month
                ? `${formatMoney(month.incomeMinor, currency, locale)} received, ${month.label}`
                : undefined
            }
          >
            {month ? (
              <div className="px-4 pb-5 pt-2 md:px-5">
                <PaydaySplit spend={spend} locked={locked} currency={currency} locale={locale} />
              </div>
            ) : (
              <EmptyState
                title="No salary yet"
                description="Amounts will show here once they record a salary."
              />
            )}
          </Panel>
          <Panel title="Buckets" description={month ? `Amounts in ${currency}` : undefined}>
            {buckets.length === 0 ? (
              <EmptyState title="No buckets yet" description="They haven’t set up their budget." />
            ) : (
              <PlainTable
                label="Buckets"
                columns={columns}
                rows={buckets}
                rowKey={(b) => b.id}
                card={(b) => (
                  <div className="text-sm">
                    <div className="flex items-baseline justify-between gap-4 text-base">
                      <p className="min-w-0 break-words font-medium">{b.name}</p>
                      <p className="money shrink-0">
                        {left(b)} {month && <span className="text-muted-foreground">left</span>}
                      </p>
                    </div>
                    <div className="mt-1 flex justify-between gap-4 text-muted-foreground">
                      <span>
                        {type(b)}, {roundPercent(b.percentage)}%
                      </span>
                      {month && (
                        <span className="money">
                          {digits(b.spentMinor)} of {digits(b.allocatedMinor)} spent
                        </span>
                      )}
                    </div>
                  </div>
                )}
              />
            )}
          </Panel>
        </div>
        <Panel title="Account" className="xl:col-span-4">
          <dl className="divide-y border-t text-sm">
            {details.map(([label, value]) => (
              <div
                key={label}
                className="flex min-h-12 items-center justify-between gap-4 px-4 py-2 md:px-5"
              >
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="text-right font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>

      <Panel title="Activity">
        {activity.length === 0 ? (
          <EmptyState
            title="No activity yet"
            description="Actions by or on this account will show here."
          />
        ) : (
          <AuditTable logs={activity} locale={locale} />
        )}
      </Panel>
    </div>
  );
}
