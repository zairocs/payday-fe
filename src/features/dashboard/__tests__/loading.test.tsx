import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { apiClient } from '@/lib/api/client';
import { loadMockDb, resetMockDb } from '@/lib/api/mockDb';
import { useAuthStore } from '@/store/authStore';
import { DashboardPage } from '@/features/dashboard/DashboardPage';

beforeEach(() => {
  resetMockDb();
  useAuthStore.setState({ user: loadMockDb().users[0]! });
});
afterEach(() => vi.restoreAllMocks());

it('keeps the skeleton until loans arrive, so amounts never show as zero first', async () => {
  let finish = () => {};
  const loans = loadMockDb().loans;
  vi.spyOn(apiClient, 'listLoans').mockReturnValue(
    new Promise((resolve) => (finish = () => resolve(loans))),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await new Promise((r) => setTimeout(r, 100));
  expect(screen.getByRole('status', { name: 'Loading dashboard' })).toBeInTheDocument();
  finish();
  expect(await screen.findByText('Owed to you')).toBeInTheDocument();
  expect(screen.queryByRole('status', { name: 'Loading dashboard' })).not.toBeInTheDocument();
});
