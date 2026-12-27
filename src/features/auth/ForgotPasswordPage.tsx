import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { apiClient } from '@/lib/api/client';
import { emailField } from '@/lib/validation';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/shared/Field';
import { AuthLayout, AuthLink, FormError } from '@/features/auth/components/AuthLayout';

const schema = z.object({ email: emailField });
type FormValues = z.infer<typeof schema>;

export function ForgotPasswordPage() {
  const [sent, setSent] = useState<string | null>(null);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '' },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: FormValues) {
    try {
      setSent((await apiClient.forgotPassword(values.email)).message);
    } catch (err) {
      form.setError('root', {
        message: err instanceof Error ? err.message : 'The link wasn’t sent. Try again.',
      });
    }
  }

  return (
    <AuthLayout
      title={sent ? 'Check your email' : 'Reset your password'}
      description={sent ? undefined : 'Enter your email and we’ll send you a reset link.'}
      footer={<AuthLink to="/login">Back to sign in</AuthLink>}
    >
      {sent ? (
        <div className="space-y-5">
          <p role="status" className="break-words">
            {sent}
          </p>
          <Button asChild fullWidth>
            <Link to="/reset-password">Choose a new password</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-5">
          <FormError>{errors.root?.message}</FormError>
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            {...form.register('email')}
          />
          <Button type="submit" fullWidth loading={isSubmitting} loadingText="Sending link…">
            Send reset link
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
