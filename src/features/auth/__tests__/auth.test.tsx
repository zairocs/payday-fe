import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/authStore';
import { user } from '@/test/fixtures';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage';

const show = (page: React.ReactNode, path = '/') =>
  render(<MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>);
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  useAuthStore.setState({ user: null });
});

describe('LoginPage', () => {
  it('starts empty, and signs in', async () => {
    const login = vi.spyOn(apiClient, 'login').mockResolvedValue({ accessToken: 't', user });
    show(<LoginPage />);
    expect(screen.getByLabelText('Email')).toHaveValue('');
    await userEvent.type(screen.getByLabelText('Email'), user.email);
    await userEvent.type(screen.getByLabelText('Password'), 'secret');
    await press('Sign in');
    await waitFor(() => expect(useAuthStore.getState().user).toEqual(user));
    expect(login).toHaveBeenCalledWith(user.email, 'secret');
  });

  it('shows an error beside each empty field', async () => {
    const login = vi.spyOn(apiClient, 'login');
    show(<LoginPage />);
    await press('Sign in');
    expect(await screen.findByText('Enter your email.')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Enter your password.');
    expect(login).not.toHaveBeenCalled();
  });

  it('shows why signing in failed above the form', async () => {
    vi.spyOn(apiClient, 'login').mockRejectedValue(new Error('No match'));
    show(<LoginPage />);
    await userEvent.type(screen.getByLabelText('Password'), 'wrong');
    await userEvent.type(screen.getByLabelText('Email'), 'nobody@example.com');
    await press('Sign in');
    expect(await screen.findByRole('alert')).toHaveTextContent('No match');
    expect(useAuthStore.getState().user).toBeNull();
  });

  it('can show and hide the password', async () => {
    show(<LoginPage />);
    await press('Show password');
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');
    await press('Hide password');
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
  });
});

it('RegisterPage rejects a bad email and a short password', async () => {
  const register = vi.spyOn(apiClient, 'register');
  show(<RegisterPage />);
  await userEvent.type(screen.getByLabelText('Full name'), 'Sara Khan');
  await userEvent.type(screen.getByLabelText('Email'), 'sara@');
  await userEvent.type(screen.getByLabelText('Password'), 'short');
  await press('Create account');
  expect(await screen.findByText(/Enter a full email address/)).toBeInTheDocument();
  expect(screen.getByText('Use at least 8 characters.')).toBeInTheDocument();
  expect(register).not.toHaveBeenCalled();
});

it('ResetPasswordPage needs a token', async () => {
  const reset = vi.spyOn(apiClient, 'resetPassword').mockResolvedValue({ message: 'Done' });
  const { unmount } = show(<ResetPasswordPage />);
  expect(screen.getByRole('link', { name: 'Reset with a code' })).toBeInTheDocument();
  unmount();
  show(<ResetPasswordPage />, '/reset-password?token=abc');
  await userEvent.type(screen.getByLabelText('New password'), 'longenough1');
  await userEvent.type(screen.getByLabelText('Confirm password'), 'longenough1');
  await press('Update password');
  await waitFor(() => expect(reset).toHaveBeenCalledWith('abc', 'longenough1'));
});

it('ResetPasswordPage rejects passwords that don’t match', async () => {
  const reset = vi.spyOn(apiClient, 'resetPassword');
  show(<ResetPasswordPage />, '/reset-password?token=abc');
  await userEvent.type(screen.getByLabelText('New password'), 'longenough1');
  await userEvent.type(screen.getByLabelText('Confirm password'), 'longenough2');
  await press('Update password');
  expect(await screen.findByText('The passwords don’t match.')).toBeInTheDocument();
  expect(reset).not.toHaveBeenCalled();
});

it('ForgotPasswordPage says when no account uses the email, then takes the code', async () => {
  const [failed, done] = [vi.spyOn(toast, 'error'), vi.spyOn(toast, 'success')];
  vi.spyOn(apiClient, 'forgotPassword')
    .mockRejectedValueOnce(new Error('No account uses a@example.com'))
    .mockResolvedValue({ message: 'Code sent to a@example.com' });
  const verify = vi
    .spyOn(apiClient, 'verifyResetCode')
    .mockRejectedValueOnce(new Error('That code isn’t right'))
    .mockResolvedValue({ token: 'abc' });
  render(
    <MemoryRouter initialEntries={['/forgot-password']}>
      <Routes>
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Routes>
    </MemoryRouter>,
  );
  await userEvent.type(screen.getByLabelText('Email'), 'a@example.com');
  await press('Send code');
  await waitFor(() => expect(failed).toHaveBeenCalledWith('No account uses a@example.com'));
  await press('Send code');
  expect(await screen.findByText('Check your email')).toBeInTheDocument();
  expect(done).toHaveBeenCalledWith('Code sent to a@example.com');

  const code = screen.getByLabelText('6-digit code');
  await userEvent.type(code, '111111');
  expect(await screen.findByText('That code isn’t right')).toBeInTheDocument();
  expect(code).toHaveValue('');
  // The last digit sends it, without pressing Continue.
  await userEvent.type(code, '012345');
  expect(await screen.findByText('Choose a new password')).toBeInTheDocument();
  expect(verify).toHaveBeenLastCalledWith('a@example.com', '012345');
});
