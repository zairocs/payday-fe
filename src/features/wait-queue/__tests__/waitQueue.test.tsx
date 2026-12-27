import { beforeEach, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/authStore';
import { buckets, user, waitItem as item } from '@/test/fixtures';
import { WaitQueuePage } from '@/features/wait-queue/WaitQueuePage';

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

it('keeps Buy locked while the wait is running, but lets it be dropped', async () => {
  const resolve = vi.spyOn(apiClient, 'resolveWaitItem').mockResolvedValue(item);
  show(daysFromNow(2.5));
  expect((await screen.findAllByRole('button', { name: `Buy ${item.name}` }))[0]).toBeDisabled();
  await userEvent.click(screen.getAllByRole('button', { name: `Drop ${item.name}` })[0]!);
  await waitFor(() => expect(resolve).toHaveBeenCalledWith(item.id, 'DROP'));
});

it('buys straight away once the wait is over', async () => {
  const resolve = vi.spyOn(apiClient, 'resolveWaitItem').mockResolvedValue(item);
  show(daysFromNow(-1));
  await clickBuy();
  await waitFor(() => expect(resolve).toHaveBeenCalledWith(item.id, 'BUY'));
});
