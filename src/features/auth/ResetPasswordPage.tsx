import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { apiClient } from '@/lib/api/client';
import { newPasswordField } from '@/lib/validation';
import { Button } from '@/components/ui/button';
import { PasswordField } from '@/components/shared/Field';
import { AuthLayout, AuthLink, FormError } from '@/features/auth/components/AuthLayout';
import { PasswordStrength } from '@/features/auth/components/PasswordStrength';

const schema = z
  .object({
    password: newPasswordField,
    confirm: z.string().min(1, 'Enter the password again.'),
  })
  .refine((v) => v.password === v.confirm, {
    path: ['confirm'],
    message: 'The passwords don’t match.',
  });
type FormValues = z.infer<typeof schema>;

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const token = useSearchParams()[0].get('token');
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { password: '', confirm: '' },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: FormValues) {
    try {
      const res = await apiClient.resetPassword(token!, values.password);
      toast.success(res.message);
      navigate('/login');
    } catch (err) {
      form.setError('root', {
        message: err instanceof Error ? err.message : 'Your password wasn’t updated. Try again.',
      });
    }
  }

  if (!token) {
    return (
      <AuthLayout
        title="This link isn’t complete"
        description="Open the link in your email again, or reset your password with a code."
        footer={<AuthLink to="/login">Back to sign in</AuthLink>}
      >
        <Button asChild fullWidth>
          <Link to="/forgot-password">Reset with a code</Link>
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Choose a new password"
      footer={<AuthLink to="/login">Back to sign in</AuthLink>}
    >
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-5">
        <FormError>{errors.root?.message}</FormError>
        <div>
          <PasswordField
            label="New password"
            placeholder="Create a new password"
            autoComplete="new-password"
            hint="At least 8 characters."
            error={errors.password?.message}
            {...form.register('password')}
          />
          <PasswordStrength password={form.watch('password')} />
        </div>
        <PasswordField
          label="Confirm password"
          placeholder="Enter it again"
          autoComplete="new-password"
          error={errors.confirm?.message}
          {...form.register('confirm')}
        />
        <Button type="submit" fullWidth loading={isSubmitting} loadingText="Updating password…">
          Update password
        </Button>
      </form>
    </AuthLayout>
  );
}
