import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { apiClient } from '@/lib/api/client';
import { emailField } from '@/lib/validation';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { PasswordField, TextField } from '@/components/shared/Field';
import { AuthLayout, AuthLink, FormError } from '@/features/auth/components/AuthLayout';

const schema = z.object({
  email: emailField,
  password: z.string().min(1, 'Enter your password.'),
});
type FormValues = z.infer<typeof schema>;

const DEMO_PASSWORD = 'demo1234';
const DEMO_ACCOUNTS = [
  { label: 'Demo user', email: 'user@payday.demo' },
  { label: 'Demo admin', email: 'admin@payday.demo' },
];

export function LoginPage() {
  const navigate = useNavigate();
  const setUser = useAuthStore((s) => s.setUser);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: DEMO_ACCOUNTS[0]!.email, password: DEMO_PASSWORD },
  });
  const { errors, isSubmitting } = form.formState;
  const email = form.watch('email');

  async function onSubmit(values: FormValues) {
    try {
      const { user } = await apiClient.login(values.email, values.password);
      setUser(user);
      toast.success(`Welcome back, ${user.name}`);
      navigate('/');
    } catch (err) {
      form.setError('root', { message: err instanceof Error ? err.message : 'Sign in failed.' });
    }
  }

  return (
    <AuthLayout
      title="Sign in"
      footer={
        <>
          New to Paydrop? <AuthLink to="/register">Create an account</AuthLink>
        </>
      }
    >
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-5">
        <FormError>{errors.root?.message}</FormError>
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...form.register('email')}
        />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          error={errors.password?.message}
          action={<AuthLink to="/forgot-password">Forgot password?</AuthLink>}
          {...form.register('password')}
        />
        <Button type="submit" fullWidth loading={isSubmitting} loadingText="Signing in…">
          Sign in
        </Button>
      </form>

      <section aria-labelledby="demo-accounts" className="mt-8 border-t pt-6">
        <h2 id="demo-accounts" className="text-sm font-medium">
          Try a demo account
        </h2>
        <p className="text-sm text-muted-foreground">Choose one, then sign in.</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {DEMO_ACCOUNTS.map((account) => (
            <Button
              key={account.email}
              variant="outline"
              aria-pressed={email === account.email}
              className="aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-accent-foreground"
              onClick={() => form.reset({ email: account.email, password: DEMO_PASSWORD })}
            >
              {account.label}
            </Button>
          ))}
        </div>
      </section>
    </AuthLayout>
  );
}
