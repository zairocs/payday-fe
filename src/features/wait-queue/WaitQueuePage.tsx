import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus } from 'lucide-react';
import {
  WaitItemStatus,
  calculateSavedByWaitingMinor,
  formatMoney,
  getWaitDaysRemaining,
  isWaitPeriodComplete,
  type WaitItem,
} from '@/domain';
import { apiClient } from '@/lib/api/client';
import { formatDate } from '@/lib/date';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Money } from '@/components/ui/Money';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { Pagination } from '@/components/ui/Pagination';
import { Panel } from '@/components/ui/Panel';
import { StatStrip } from '@/components/ui/StatStrip';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { usePagination } from '@/components/ui/usePagination';
import { NewItemDialog } from '@/features/wait-queue/components/NewItemDialog';
import { WaitTracker } from '@/features/wait-queue/components/WaitTracker';

export function WaitQueuePage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [buyingEarly, setBuyingEarly] = useState<WaitItem | null>(null);

  const {
    data: items,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['waitQueue', user?.id],
    queryFn: () => apiClient.listWaitItems(user!.id),
    enabled: Boolean(user),
  });
  const { data: buckets = [] } = useQuery({
    queryKey: ['buckets', user?.id],
    queryFn: () => apiClient.getBuckets(user!.id),
    enabled: Boolean(user),
  });

  const resolveMutation = useMutation({
    mutationFn: ({ item, action }: { item: WaitItem; action: 'BUY' | 'DROP' }) =>
      apiClient.resolveWaitItem(user!.id, item.id, action),
    onSuccess: (_data, { item, action }) => {
      queryClient.invalidateQueries({ queryKey: ['waitQueue', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['reports', user?.id] });
      toast.success(
        action === 'BUY'
          ? `${item.name} bought and added to expenses`
          : `${item.name} dropped. ${formatMoney(item.priceMinor, item.currency, user?.locale)} saved`,
      );
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (isError) return <ErrorState title="Your wait queue didn’t load" onRetry={() => refetch()} />;
  if (!items) return <PageSkeleton label="Loading wait queue" />;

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

  function buy(item: WaitItem) {
    if (isWaitPeriodComplete(item.waitUntil)) resolveMutation.mutate({ item, action: 'BUY' });
    else setBuyingEarly(item);
  }

  const actions = (item: WaitItem) => (
    <div className="flex gap-2">
      <Button
        variant="soft"
        size="sm"
        className="flex-1 md:flex-none"
        aria-label={`Drop ${item.name}`}
        disabled={resolveMutation.isPending}
        onClick={() => resolveMutation.mutate({ item, action: 'DROP' })}
      >
        Drop it
      </Button>
      <Button
        variant={isWaitPeriodComplete(item.waitUntil) ? 'primary' : 'ghost'}
        size="sm"
        className="flex-1 md:flex-none"
        aria-label={`Buy ${item.name}`}
        disabled={resolveMutation.isPending}
        onClick={() => buy(item)}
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
      <ConfirmDialog
        open={buyingEarly !== null}
        onClose={() => setBuyingEarly(null)}
        title={`Buy ${buyingEarly?.name ?? 'it'} early?`}
        description={
          buyingEarly
            ? `The wait has ${daysText(getWaitDaysRemaining(buyingEarly.waitUntil))} left. Buying now takes ${money(buyingEarly.priceMinor)} out of ${bucketName(buyingEarly)}.`
            : ''
        }
        confirmLabel="Buy now"
        onConfirm={() =>
          buyingEarly && resolveMutation.mutate({ item: buyingEarly, action: 'BUY' })
        }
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

function daysText(days: number): string {
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}
