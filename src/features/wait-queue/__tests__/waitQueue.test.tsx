import { beforeEach, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WaitItemStatus } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { createSeedDatabase } from '@/lib/api/mockDb';
import { useAuthStore } from '@/store/authStore';
import { WaitQueuePage } from '@/features/wait-queue/WaitQueuePage';

const db = createSeedDatabase();
const buckets = db.buckets.filter((b) => b.userId === db.users[0]!.id);
const user = db.users[0]!;
const item = db.waitQueue.find((w) => w.status === WaitItemStatus.WAITING)!;

function show(waitUntil: string) {
  vi.spyOn(apiClient, 'listWaitItems').mockResolvedValue([{ ...item, waitUntil }]);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <WaitQueuePage />
    </QueryClientProvider>,
  );
}
const daysFromNow = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const clickBuy = async () =>
  userEvent.click((await screen.findAllByRole('button', { name: `Buy ${item.name}` }))[0]!);

beforeEach(() => {
  vi.restoreAllMocks();
  useAuthStore.setState({ user });
  vi.spyOn(apiClient, 'getBuckets').mockResolvedValue(buckets);
});

it('asks before buying while the wait is still running', async () => {
  const resolve = vi.spyOn(apiClient, 'resolveWaitItem').mockResolvedValue(item);
  show(daysFromNow(2.5));
  await clickBuy();
  expect(screen.getByRole('alertdialog')).toHaveTextContent('3 days left');
  expect(resolve).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Buy now' }));
  await waitFor(() => expect(resolve).toHaveBeenCalledWith(user.id, item.id, 'BUY'));
});

it('buys straight away once the wait is over', async () => {
  const resolve = vi.spyOn(apiClient, 'resolveWaitItem').mockResolvedValue(item);
  show(daysFromNow(-1));
  await clickBuy();
  await waitFor(() => expect(resolve).toHaveBeenCalledWith(user.id, item.id, 'BUY'));
});
