import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus } from 'lucide-react';
import {
  WaitItemStatus,
  calculateSavedByWaitingMinor,
  formatMoney,
  isWaitPeriodComplete,
  type WaitItem,
} from '@/domain';
import { apiClient } from '@/lib/api/client';
import { refreshBudget } from '@/lib/api/refreshBudget';
import { formatDate } from '@/lib/date';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/shared/DataTable';
import { Money } from '@/components/shared/Money';
import { PageHeader } from '@/components/shared/PageHeader';
import { PageSkeleton } from '@/components/shared/PageSkeleton';
import { Pagination } from '@/components/shared/Pagination';
import { Panel } from '@/components/shared/Panel';
import { StatStrip } from '@/components/shared/StatStrip';
import { EmptyState, ErrorState } from '@/components/shared/States';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePagination } from '@/components/shared/usePagination';
import { NewItemDialog } from '@/features/wait-queue/components/NewItemDialog';
import { WaitTracker } from '@/features/wait-queue/components/WaitTracker';

export function WaitQueuePage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);

  const {
    data: items,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['waitQueue', user?.id],
    queryFn: () => apiClient.listWaitItems(user!.id),
    enabled: Boolean(user),
  });
  const { data: buckets = [], isPending: bucketsLoading } = useQuery({
    queryKey: ['buckets', user?.id],
    queryFn: () => apiClient.getBuckets(user!.id),
    enabled: Boolean(user),
  });

  const resolveMutation = useMutation({
    mutationFn: ({ item, action }: { item: WaitItem; action: 'BUY' | 'DROP' }) =>
      apiClient.resolveWaitItem(user!.id, item.id, action),
    onSuccess: (_data, { item, action }) => {
      refreshBudget(queryClient, user?.id, 'waitQueue');
      toast.success(
        action === 'BUY'
          ? `${item.name} bought and added to expenses`
          : `${item.name} dropped. ${formatMoney(item.priceMinor, item.currency, user?.locale)} saved`,
      );
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (isError) return <ErrorState title="Your wait queue didn’t load" onRetry={() => refetch()} />;
  if (!items || bucketsLoading)
    return <PageSkeleton label="Loading wait queue" stats={3} rows={3} />;

  const currency = items[0]?.currency ?? user?.currency ?? 'PKR';
  const locale = user?.locale ?? 'en-US';
  const bucketNames = new Map(buckets.map((b) => [b.id, b.name]));
  const bucketName = (item: WaitItem) => bucketNames.get(item.bucketId) ?? 'Removed bucket';
  const waiting = items
    .filter((i) => i.status === WaitItemStatus.WAITING)
    .sort((a, b) => a.waitUntil.localeCompare(b.waitUntil));
  const decided = items
    .filter((i) => i.status !== WaitItemStatus.WAITING)
    .sort((a, b) => (b.resolvedAt ?? '').localeCompare(a.resolvedAt ?? ''));

  const money = (minor: number) => formatMoney(minor, currency, locale);
  const price = (item: WaitItem) => (
    <span className="money font-semibold">{money(item.priceMinor)}</span>
  );

  // Buying unlocks when the wait is over. Dropping is always possible.
  const actions = (item: WaitItem) => (
    <div className="flex gap-2">
      <Button
        variant="outline"
        size="sm"
        className="flex-1 md:flex-none"
        aria-label={`Drop ${item.name}`}
        disabled={resolveMutation.isPending}
        onClick={() => resolveMutation.mutate({ item, action: 'DROP' })}
      >
        Drop it
      </Button>
      <Button
        variant={isWaitPeriodComplete(item.waitUntil) ? 'default' : 'outline'}
        size="sm"
        className="flex-1 md:flex-none"
        aria-label={`Buy ${item.name}`}
        disabled={resolveMutation.isPending || !isWaitPeriodComplete(item.waitUntil)}
        onClick={() => resolveMutation.mutate({ item, action: 'BUY' })}
      >
        Buy
      </Button>
    </div>
  );

  const waitingColumns: Column<WaitItem>[] = [
    {
      header: 'Item',
      cell: (item) => (
        <>
          <p className="break-words font-medium">{item.name}</p>
          <p className="text-muted-foreground">{bucketName(item)}</p>
        </>
      ),
    },
    {
      header: '7-day wait',
      className: 'w-[26%]',
      cell: (item) => <WaitTracker waitUntil={item.waitUntil} />,
    },
    {
      header: 'Price',
      numeric: true,
      cell: (item) => <span className="font-semibold">{money(item.priceMinor)}</span>,
    },
    { header: 'Actions', hideHeader: true, className: 'w-px pl-6', cell: actions },
  ];

  return (
    <div className="space-y-4 md:space-y-5">
      <PageHeader
        title="Wait queue"
        description="Give non-essential buys 7 days before you decide."
        action={
          <Button fullWidth="mobile" onClick={() => setCreateOpen(true)} icon={Plus}>
            New item
          </Button>
        }
      />

      <StatStrip
        label="Wait queue totals"
        stats={[
          {
            label: 'Saved by waiting',
            value: (
              <Money
                amountMinor={calculateSavedByWaitingMinor(items)}
                currency={currency}
                locale={locale}
                className="text-success"
              />
            ),
          },
          {
            label: 'Price of waiting items',
            value: (
              <Money
                amountMinor={waiting.reduce((sum, i) => sum + i.priceMinor, 0)}
                currency={currency}
                locale={locale}
              />
            ),
          },
          { label: 'Items waiting', value: <span className="figure">{waiting.length}</span> },
        ]}
      />

      <div className="grid gap-4 md:gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel title="Waiting">
          {waiting.length === 0 ? (
            <EmptyState
              title="Nothing waiting"
              description="Tempted by something? Add it here and see if you still want it in 7 days."
            />
          ) : (
            <DataTable
              label="Waiting items"
              columns={waitingColumns}
              rows={waiting}
              rowKey={(item) => item.id}
              card={(item) => (
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="break-words font-semibold">{item.name}</p>
                      <p className="text-sm text-muted-foreground">{bucketName(item)}</p>
                    </div>
                    <div className="shrink-0 text-right">{price(item)}</div>
                  </div>
                  <WaitTracker waitUntil={item.waitUntil} />
                  {actions(item)}
                </div>
              )}
            />
          )}
        </Panel>

        <Panel title="Decided">
          {decided.length === 0 ? (
            <EmptyState
              title="No decisions yet"
              description="Items you buy or drop will show here."
            />
          ) : (
            <DecidedList items={decided} locale={locale} />
          )}
        </Panel>
      </div>

      <NewItemDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        buckets={buckets}
        currency={currency}
      />
    </div>
  );
}

function DecidedList({ items, locale }: { items: WaitItem[]; locale: string }) {
  const { pageRows, pagination } = usePagination(items);
  const money = (item: WaitItem) => formatMoney(item.priceMinor, item.currency, locale);
  return (
    <>
      <ul className="divide-y border-t">
        {pageRows.map((item) => {
          const dropped = item.status === WaitItemStatus.DROPPED;
          return (
            <li
              key={item.id}
              className="flex items-start justify-between gap-4 px-4 py-3 text-sm md:px-5"
            >
              <div className="min-w-0">
                <p className="break-words font-medium">{item.name}</p>
                <p className="text-muted-foreground">
                  {item.resolvedAt && formatDate(item.resolvedAt, locale)}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="money font-semibold">{money(item)}</p>
                {dropped ? (
                  <StatusBadge tone="good">Dropped, saved</StatusBadge>
                ) : (
                  <span className="text-muted-foreground">Bought</span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <Pagination {...pagination} label="Decided items" compact />
    </>
  );
}
