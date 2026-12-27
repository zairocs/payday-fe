import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { apiClient } from '@/lib/api/client';
import { emailField, nameField, newPasswordField } from '@/lib/validation';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { PasswordField, TextField } from '@/components/shared/Field';
import { AuthLayout, AuthLink, FormError } from '@/features/auth/components/AuthLayout';
import { PasswordStrength } from '@/features/auth/components/PasswordStrength';

const schema = z.object({
  name: nameField,
  email: emailField,
  password: newPasswordField,
});
type FormValues = z.infer<typeof schema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const setUser = useAuthStore((s) => s.setUser);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: FormValues) {
    try {
      const { user } = await apiClient.register(values);
      setUser(user);
      toast.success('Account created');
      navigate('/onboarding');
    } catch (err) {
      form.setError('root', {
        message: err instanceof Error ? err.message : 'Your account wasn’t created. Try again.',
      });
    }
  }

  return (
    <AuthLayout
      title="Create an account"
      description="Next, you’ll set your salary and buckets."
      footer={
        <>
          Already have an account? <AuthLink to="/login">Sign in</AuthLink>
        </>
      }
    >
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-5">
        <FormError>{errors.root?.message}</FormError>
        <TextField
          label="Full name"
          placeholder="Enter your full name"
          autoComplete="name"
          error={errors.name?.message}
          {...form.register('name')}
        />
        <TextField
          label="Email"
          placeholder="name@example.com"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...form.register('email')}
        />
        <div>
          <PasswordField
            label="Password"
            placeholder="Create a password"
            autoComplete="new-password"
            hint="At least 8 characters."
            error={errors.password?.message}
            {...form.register('password')}
          />
          <PasswordStrength password={form.watch('password')} />
        </div>
        <Button type="submit" fullWidth loading={isSubmitting} loadingText="Creating account…">
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
