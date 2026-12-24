import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/authStore';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage';

const show = (page: React.ReactNode) => render(<MemoryRouter>{page}</MemoryRouter>);
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  useAuthStore.setState({ user: null });
});

describe('LoginPage', () => {
  it('signs in with the chosen demo account', async () => {
    show(<LoginPage />);
    await press('Demo admin');
    await press('Sign in');
    await waitFor(() => expect(useAuthStore.getState().user?.email).toBe('admin@payday.demo'));
  });

  it('shows an error beside each empty field', async () => {
    const login = vi.spyOn(apiClient, 'login');
    show(<LoginPage />);
    await userEvent.clear(screen.getByLabelText('Email'));
    await userEvent.clear(screen.getByLabelText('Password'));
    await press('Sign in');
    expect(await screen.findByText('Enter your email.')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Enter your password.');
    expect(login).not.toHaveBeenCalled();
  });

  it('explains an unknown account above the form', async () => {
    show(<LoginPage />);
    await userEvent.clear(screen.getByLabelText('Email'));
    await userEvent.type(screen.getByLabelText('Email'), 'nobody@example.com');
    await press('Sign in');
    expect(await screen.findByRole('alert')).toHaveTextContent('No active account found');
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

it('ResetPasswordPage rejects passwords that don’t match', async () => {
  const reset = vi.spyOn(apiClient, 'resetPassword');
  show(<ResetPasswordPage />);
  await userEvent.type(screen.getByLabelText('New password'), 'longenough1');
  await userEvent.type(screen.getByLabelText('Confirm password'), 'longenough2');
  await press('Update password');
  expect(await screen.findByText('The passwords don’t match.')).toBeInTheDocument();
  expect(reset).not.toHaveBeenCalled();
});
