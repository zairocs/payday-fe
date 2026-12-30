import { expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/authStore';
import { buckets, fund, user } from '@/test/fixtures';
import { SinkingFundsPage } from '@/features/sinking-funds/SinkingFundsPage';

it('filters funds by name, and can show them all again', async () => {
  useAuthStore.setState({ user });
  vi.spyOn(apiClient, 'getBuckets').mockResolvedValue(buckets);
  vi.spyOn(apiClient, 'listSinkingFunds').mockResolvedValue([
    { ...fund, id: 'car', name: 'Car insurance' },
    { ...fund, id: 'eid', name: 'Eid clothes' },
  ]);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SinkingFundsPage />
    </QueryClientProvider>,
  );
  const search = await screen.findByLabelText('Search funds');
  const names = () =>
    within(screen.getByRole('table'))
      .getAllByText(/^(Car insurance|Eid clothes)$/)
      .map((e) => e.textContent);
  expect(names()).toHaveLength(2);

  await userEvent.type(search, ' EID ');
  expect(names()).toEqual(['Eid clothes']);

  await userEvent.type(search, 'zzz');
  expect(screen.getByText('No funds match')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Show all funds' }));
  expect(names()).toHaveLength(2);
});

it('opens a fund to edit from its row', async () => {
  useAuthStore.setState({ user });
  vi.spyOn(apiClient, 'getBuckets').mockResolvedValue(buckets);
  vi.spyOn(apiClient, 'listSinkingFunds').mockResolvedValue([fund]);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SinkingFundsPage />
    </QueryClientProvider>,
  );
  const [edit] = await screen.findAllByRole('button', { name: `Edit ${fund.name}` });
  await userEvent.click(edit!);
  expect(await screen.findByLabelText('What are you saving for?')).toHaveValue(fund.name);
});
