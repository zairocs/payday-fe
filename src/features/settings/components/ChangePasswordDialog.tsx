import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { apiClient } from '@/lib/api/client';
import { ApiError } from '@/lib/api/types';
import { reload } from '@/lib/api/reload';
import { newPasswordField } from '@/lib/validation';
import { Button } from '@/components/ui/button';
import { PasswordField } from '@/components/shared/Field';
import { Modal } from '@/components/shared/Modal';
import { PasswordStrength } from '@/features/auth/components/PasswordStrength';

const schema = z
  .object({
    current: z.string().min(1, 'Enter your current password.'),
    password: newPasswordField,
    confirm: z.string().min(1, 'Enter the password again.'),
  })
  .refine((v) => v.password === v.confirm, {
    path: ['confirm'],
    message: 'The passwords don’t match.',
  });
type FormValues = z.infer<typeof schema>;

export function ChangePasswordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Change password"
      description="Your other devices will be signed out."
    >
      <ChangePasswordForm onDone={onClose} />
    </Modal>
  );
}

function ChangePasswordForm({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { current: '', password: '', confirm: '' },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: FormValues) {
    try {
      await apiClient.changePassword(values.current, values.password);
      reload(queryClient, ['sessions']);
      toast.success('Password changed');
      onDone();
    } catch (err) {
      if (err instanceof ApiError && err.problem.code === 'password-confirm') {
        form.setError('current', { message: err.message }, { shouldFocus: true });
      } else {
        toast.error(
          err instanceof Error ? err.message : 'Your password wasn’t changed. Try again.',
        );
      }
    }
  }

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
      <PasswordField
        label="Current password"
        placeholder="Enter your current password"
        autoComplete="current-password"
        autoFocus
        error={errors.current?.message}
        {...form.register('current')}
      />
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
        label="Confirm new password"
        placeholder="Enter it again"
        autoComplete="new-password"
        error={errors.confirm?.message}
        {...form.register('confirm')}
      />
      <Button type="submit" fullWidth loading={isSubmitting} loadingText="Updating password…">
        Update password
      </Button>
    </form>
  );
}
