import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { RoleKey, RoleKeySchema } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { emailField, personNameField } from '@/lib/validation';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { SelectField, TextField } from '@/components/shared/Field';
import { Modal } from '@/components/shared/Modal';
import { ROLE_LABELS, toOptions } from '@/features/admin/labels';

const schema = z.object({
  name: personNameField,
  email: emailField,
  roleKey: RoleKeySchema,
});
type FormValues = z.infer<typeof schema>;

export function InviteUserDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Invite user">
      <InviteUserForm onDone={onClose} />
    </Modal>
  );
}

function InviteUserForm({ onDone }: { onDone: () => void }) {
  const actor = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', roleKey: RoleKey.USER },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: FormValues) {
    try {
      await apiClient.createAdminUser(actor!, values);
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      queryClient.invalidateQueries({ queryKey: ['auditLogs'] });
      toast.success('User invited (mock, no email sent)');
      onDone();
    } catch (err) {
      form.setError('email', {
        message: err instanceof Error ? err.message : 'The invite wasn’t sent. Try again.',
      });
    }
  }

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
      <TextField
        label="Name"
        autoFocus
        autoComplete="off"
        error={errors.name?.message}
        {...form.register('name')}
      />
      <TextField
        label="Email"
        type="email"
        autoComplete="off"
        error={errors.email?.message}
        {...form.register('email')}
      />
      <Controller
        control={form.control}
        name="roleKey"
        render={({ field }) => (
          <SelectField
            label="Role"
            options={toOptions(ROLE_LABELS)}
            hint="Super admins can manage every account."
            {...field}
          />
        )}
      />
      <Button type="submit" fullWidth loading={isSubmitting} loadingText="Inviting…">
        Invite user
      </Button>
    </form>
  );
}
