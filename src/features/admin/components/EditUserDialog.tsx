import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import type { User } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { emailField, personNameField } from '@/lib/validation';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/shared/Field';
import { Modal } from '@/components/shared/Modal';
import { refreshAdminData } from '@/features/admin/refresh';

const schema = z.object({ name: personNameField, email: emailField });
type FormValues = z.infer<typeof schema>;

interface EditUserDialogProps {
  open: boolean;
  onClose: () => void;
  user: User;
}

export function EditUserDialog({ open, onClose, user }: EditUserDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title="Edit user">
      <EditUserForm user={user} onDone={onClose} />
    </Modal>
  );
}

function EditUserForm({ user, onDone }: { user: User; onDone: () => void }) {
  const actor = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const queryClient = useQueryClient();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: user.name, email: user.email },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: FormValues) {
    try {
      const updated = await apiClient.updateAdminUser(user.id, values);
      if (updated.id === actor?.id) setUser(updated);
      refreshAdminData(queryClient);
      toast.success('Changes saved');
      onDone();
    } catch (err) {
      form.setError('email', {
        message: err instanceof Error ? err.message : 'The changes weren’t saved. Try again.',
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
        hint="They sign in with this email."
        error={errors.email?.message}
        {...form.register('email')}
      />
      <Button type="submit" fullWidth loading={isSubmitting} loadingText="Saving…">
        Save changes
      </Button>
    </form>
  );
}
