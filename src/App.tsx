import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PermissionKey, can } from '@/domain';
import { ThemeProvider } from '@/components/ThemeProvider';
import { Toaster } from '@/components/ui/sonner';
import { AppLayout } from '@/components/AppLayout';
import { useIdleSignOut } from '@/components/useIdleSignOut';
import { Logo } from '@/components/Logo';
import { ErrorState } from '@/components/shared/States';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/authStore';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage';
import { OnboardingPage } from '@/features/onboarding/OnboardingPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { ExpensesPage } from '@/features/expenses/ExpensesPage';
import { RecurringPage } from '@/features/recurring/RecurringPage';
import { WaitQueuePage } from '@/features/wait-queue/WaitQueuePage';
import { SinkingFundsPage } from '@/features/sinking-funds/SinkingFundsPage';
import { LoansPage } from '@/features/loans/LoansPage';
import { ReportsPage } from '@/features/reports/ReportsPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { PrivacyPolicyPage } from '@/features/privacy/PrivacyPolicyPage';
import { AdminUsersPage } from '@/features/admin/AdminUsersPage';
import { AdminUserDetailPage } from '@/features/admin/AdminUserDetailPage';
import { AdminAuditLogPage } from '@/features/admin/AdminAuditLogPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

// The next person on this device must never see the last one's data.
useAuthStore.subscribe((now, before) => {
  if (before.user && now.user?.id !== before.user.id) queryClient.clear();
});

/** Finds out who is signed in before showing a page, so a refresh stays where it was. */
export function SessionGate({ children }: { children: React.ReactNode }) {
  const setUser = useAuthStore((s) => s.setUser);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  const restore = useCallback(async () => {
    setState('loading');
    try {
      setUser(await apiClient.restoreSession());
      setState('ready');
    } catch {
      setState('failed');
    }
  }, [setUser]);
  useEffect(() => void restore(), [restore]);

  if (state === 'ready') return children;
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      {state === 'loading' ? (
        <div role="status" aria-label="Loading Paydrop" className="animate-pulse">
          <Logo />
        </div>
      ) : (
        <ErrorState title="Paydrop can’t be reached" onRetry={restore} />
      )}
    </main>
  );
}

/**
 * Setup runs once, before anything else. Running it again would replace the buckets that past
 * expenses belong to.
 */
export function RequireAuth({
  children,
  setup = false,
}: {
  children: React.ReactNode;
  /** For the setup page itself. */
  setup?: boolean;
}) {
  const user = useAuthStore((s) => s.user);
  useIdleSignOut();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (user.onboardingCompleted === setup) {
    return <Navigate to={setup ? '/' : '/onboarding'} replace />;
  }
  return <>{children}</>;
}

function RequirePermission({
  permission,
  children,
}: {
  permission: PermissionKey;
  children: React.ReactNode;
}) {
  const user = useAuthStore((s) => s.user);
  if (!can(user, permission)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <BrowserRouter>
          <SessionGate>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route
                path="/onboarding"
                element={
                  <RequireAuth setup>
                    <OnboardingPage />
                  </RequireAuth>
                }
              />
              <Route
                element={
                  <RequireAuth>
                    <AppLayout />
                  </RequireAuth>
                }
              >
                <Route index element={<DashboardPage />} />
                <Route path="expenses" element={<ExpensesPage />} />
                <Route path="recurring" element={<RecurringPage />} />
                <Route path="wait-queue" element={<WaitQueuePage />} />
                <Route path="sinking-funds" element={<SinkingFundsPage />} />
                <Route path="loans" element={<LoansPage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="privacy" element={<PrivacyPolicyPage />} />
                <Route path="admin" element={<Navigate to="/admin/users" replace />} />
                <Route
                  path="admin/users"
                  element={
                    <RequirePermission permission={PermissionKey.USERS_READ}>
                      <AdminUsersPage />
                    </RequirePermission>
                  }
                />
                <Route
                  path="admin/users/:userId"
                  element={
                    <RequirePermission permission={PermissionKey.USERS_READ}>
                      <AdminUserDetailPage />
                    </RequirePermission>
                  }
                />
                <Route
                  path="admin/audit"
                  element={
                    <RequirePermission permission={PermissionKey.AUDIT_READ}>
                      <AdminAuditLogPage />
                    </RequirePermission>
                  }
                />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </SessionGate>
        </BrowserRouter>
        <Toaster />
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
