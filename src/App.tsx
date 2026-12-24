import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { PermissionKey, can } from '@/domain';
import { ThemeProvider } from '@/components/ThemeProvider';
import { useTheme } from '@/components/useTheme';
import { AppLayout } from '@/components/AppLayout';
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
import { AdminOverviewPage } from '@/features/admin/AdminOverviewPage';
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

function RequireAuth({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user);
  if (!user) {
    return <Navigate to="/login" replace />;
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

function ThemedToaster() {
  const { theme } = useTheme();
  return (
    <Toaster
      richColors
      position="bottom-right"
      theme={theme === 'dark' ? 'dark' : 'light'}
    />
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route
              path="/onboarding"
              element={
                <RequireAuth>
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
              <Route
                path="admin"
                element={
                  <RequirePermission permission={PermissionKey.ADMIN_ACCESS}>
                    <AdminOverviewPage />
                  </RequirePermission>
                }
              />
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
        </BrowserRouter>
        <ThemedToaster />
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
