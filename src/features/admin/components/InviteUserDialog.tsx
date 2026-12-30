import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { RoleKey, RoleKeySchema } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { emailField, personNameField } from '@/lib/validation';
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
  const queryClient = useQueryClient();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', roleKey: RoleKey.USER },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: FormValues) {
    try {
      const { emailSent } = await apiClient.createAdminUser(values);
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      queryClient.invalidateQueries({ queryKey: ['auditLogs'] });
      if (emailSent) toast.success('Invite sent');
      else {
        toast.warning(
          'The account was added, but the email couldn’t be sent. To send another, choose “Force password reset” in their Actions menu.',
          { duration: 10_000 },
        );
      }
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
        placeholder="Enter their full name"
        autoFocus
        autoComplete="off"
        error={errors.name?.message}
        {...form.register('name')}
      />
      <TextField
        label="Email"
        placeholder="name@example.com"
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
