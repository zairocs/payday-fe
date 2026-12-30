import { beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeMode } from '@/domain';
import type { UserSession } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { ApiError } from '@/lib/api/types';
import { initials, shortName } from '@/lib/person';
import { useAuthStore } from '@/store/authStore';
import { ThemeContext } from '@/components/useTheme';
import { buckets, user } from '@/test/fixtures';
import { SettingsPage } from '@/features/settings/SettingsPage';

const update = vi.spyOn(apiClient, 'updateProfile');

beforeEach(() => {
  update.mockReset().mockImplementation(async (patch) => ({ ...user, ...patch }));
  vi.spyOn(apiClient, 'listSessions').mockResolvedValue([]);
  vi.spyOn(apiClient, 'getBuckets').mockResolvedValue(buckets);
  useAuthStore.setState({ user });
  open();
});

function open() {
  render(
    <ThemeContext.Provider value={{ theme: ThemeMode.LIGHT, isDark: false, setTheme: vi.fn() }}>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <SettingsPage />
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeContext.Provider>,
  );
}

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
  expect(update).toHaveBeenCalledWith({ name: 'Sara Khan' });
  expect(screen.getByRole('heading', { name: 'Sara Khan' })).toBeInTheDocument();
});

it('keeps the dialog open when saving fails', async () => {
  update.mockRejectedValue(new Error('Offline'));
  await userEvent.click(screen.getByRole('button', { name: 'Edit name' }));
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(update).toHaveBeenCalled());
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));

it('changes the password, showing a wrong current one beside its field', async () => {
  const change = vi
    .spyOn(apiClient, 'changePassword')
    .mockRejectedValueOnce(
      new ApiError({
        type: 'about:blank',
        title: 'That password isn’t right.',
        status: 403,
        code: 'password-confirm',
      }),
    )
    .mockResolvedValueOnce();
  await click('Change password');
  await userEvent.type(screen.getByLabelText('Current password'), 'old password');
  await userEvent.type(screen.getByLabelText('New password'), 'new password');
  await userEvent.type(screen.getByLabelText('Confirm new password'), 'different');
  await click('Update password');
  expect(await screen.findByText('The passwords don’t match.')).toBeInTheDocument();
  expect(change).not.toHaveBeenCalled();

  await userEvent.clear(screen.getByLabelText('Confirm new password'));
  await userEvent.type(screen.getByLabelText('Confirm new password'), 'new password');
  await click('Update password');
  expect(await screen.findByText('That password isn’t right.')).toBeInTheDocument();
  expect(screen.getByLabelText('Current password')).toHaveAttribute('aria-invalid', 'true');

  await click('Update password');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(change).toHaveBeenLastCalledWith('old password', 'new password');
});

it('offers to sign out other devices only when there are some', async () => {
  const session = (id: string, isCurrent: boolean) =>
    ({ id, isCurrent, device: `Device ${id}`, ipAddress: '10.0.0.1' }) as UserSession;
  const name = 'Sign out others';
  await screen.findByText('No other devices are signed in');
  expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
  cleanup();

  vi.mocked(apiClient.listSessions).mockResolvedValue([session('a', true), session('b', false)]);
  const revoke = vi.spyOn(apiClient, 'revokeOtherSessions').mockResolvedValue({ revoked: 1 });
  open();
  await userEvent.click(await screen.findByRole('button', { name }));
  expect(revoke).not.toHaveBeenCalled();
  vi.mocked(apiClient.listSessions).mockResolvedValue([session('a', true)]);
  await userEvent.click(await screen.findByRole('button', { name: 'Sign out other devices' }));
  await waitFor(() => expect(screen.queryByText('Device b')).not.toBeInTheDocument());
  expect(screen.getByText('Device a')).toBeInTheDocument();
});

it('shortens names', () => {
  expect(shortName('Alex Morgan (Work)')).toBe('Alex Morgan');
  expect(initials('Alex Morgan (Work)')).toBe('AM');
  expect(initials('sara')).toBe('S');
});
