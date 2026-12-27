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

export function LoginPage() {
  const navigate = useNavigate();
  const setUser = useAuthStore((s) => s.setUser);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;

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
          placeholder="name@example.com"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...form.register('email')}
        />
        <PasswordField
          label="Password"
          placeholder="Enter your password"
          autoComplete="current-password"
          error={errors.password?.message}
          action={<AuthLink to="/forgot-password">Forgot password?</AuthLink>}
          {...form.register('password')}
        />
        <Button type="submit" fullWidth loading={isSubmitting} loadingText="Signing in…">
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}
