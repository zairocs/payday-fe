import { beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeMode } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { createSeedDatabase } from '@/lib/api/mockDb';
import { initials, shortName } from '@/lib/person';
import { useAuthStore } from '@/store/authStore';
import { ThemeContext } from '@/components/useTheme';
import { SettingsPage } from '@/features/settings/SettingsPage';

const user = createSeedDatabase().users[0]!;
const update = vi.spyOn(apiClient, 'updateProfile');

beforeEach(() => {
  update.mockReset().mockImplementation(async (_id, patch) => ({ ...user, ...patch }));
  vi.spyOn(apiClient, 'listSessions').mockResolvedValue([]);
  useAuthStore.setState({ user });
  render(
    <ThemeContext.Provider value={{ theme: ThemeMode.LIGHT, isDark: false, setTheme: vi.fn() }}>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <SettingsPage />
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeContext.Provider>,
  );
});

it('shows values, and opens a field only to edit', async () => {
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Edit name' }));
  const field = screen.getByLabelText('Name');
  await userEvent.clear(field);
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  expect(await screen.findByText('Enter your name.')).toBeInTheDocument();
  expect(update).not.toHaveBeenCalled();

  await userEvent.type(field, 'Sara Khan');
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(update).toHaveBeenCalledWith(user.id, { name: 'Sara Khan' });
  expect(screen.getByRole('heading', { name: 'Sara Khan' })).toBeInTheDocument();
});

it('keeps the dialog open when saving fails', async () => {
  update.mockRejectedValue(new Error('Offline'));
  await userEvent.click(screen.getByRole('button', { name: 'Edit name' }));
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(update).toHaveBeenCalled());
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

it('shortens names', () => {
  expect(shortName('Alex Morgan (Demo User)')).toBe('Alex Morgan');
  expect(initials('Alex Morgan (Demo User)')).toBe('AM');
  expect(initials('sara')).toBe('S');
});
