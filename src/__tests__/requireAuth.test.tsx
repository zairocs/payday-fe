import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { RequireAuth } from '@/App';
import { createSeedDatabase } from '@/lib/api/mockDb';
import { useAuthStore } from '@/store/authStore';

const user = createSeedDatabase().users[0]!;

it.each([
  ['a new account to setup', false, '/', 'Setup'],
  ['a finished account away from setup', true, '/onboarding', 'Home'],
  ['a signed-out visitor to sign in', null, '/', 'Sign in'],
])('sends %s', (_who, onboardingCompleted, path, page) => {
  useAuthStore.setState({
    user: onboardingCompleted === null ? null : { ...user, onboardingCompleted },
  });
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<RequireAuth>Home</RequireAuth>} />
        <Route path="/onboarding" element={<RequireAuth setup>Setup</RequireAuth>} />
        <Route path="/login" element="Sign in" />
      </Routes>
    </MemoryRouter>,
  );
  expect(screen.getByText(page)).toBeInTheDocument();
});
