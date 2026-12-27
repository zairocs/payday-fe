import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { z } from 'zod';
import { apiClient } from '@/lib/api/client';
import { emailField } from '@/lib/validation';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/shared/Field';
import { AuthLayout, AuthLink } from '@/features/auth/components/AuthLayout';
import { ResetCodeForm } from '@/features/auth/components/ResetCodeForm';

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
      const { message } = await apiClient.forgotPassword(values.email);
      toast.success(message);
      setSent(values.email);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The code wasn’t sent. Try again.');
    }
  }

  return (
    <AuthLayout
      title={sent ? 'Check your email' : 'Reset your password'}
      description={
        sent
          ? `Enter the code we sent to ${sent}.`
          : 'Enter your email and we’ll send you a 6-digit code.'
      }
      footer={<AuthLink to="/login">Back to sign in</AuthLink>}
    >
      {sent ? (
        <ResetCodeForm email={sent} />
      ) : (
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-5">
          <TextField
            label="Email"
            placeholder="name@example.com"
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            {...form.register('email')}
          />
          <Button type="submit" fullWidth loading={isSubmitting} loadingText="Sending code…">
            Send code
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
