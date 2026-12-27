import { useForm, type UseFormRegisterReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/shared/Modal';

interface EditFormProps {
  field: z.ZodType<string, z.ZodTypeDef, string>;
  initial: string;
  /** Resolves to true once saved. */
  onSave: (value: string) => Promise<boolean>;
  onClose: () => void;
  children: (input: UseFormRegisterReturn & { error?: string }) => React.ReactNode;
}

/** Edits one setting. The page itself only shows values. */
export function EditSettingDialog({
  open,
  title,
  ...form
}: EditFormProps & { open: boolean; title: string }) {
  return (
    <Modal open={open} onClose={form.onClose} title={title}>
      <EditForm {...form} />
    </Modal>
  );
}

function EditForm({ field, initial, onSave, onClose, children }: EditFormProps) {
  const form = useForm<{ value: string }>({
    resolver: zodResolver(z.object({ value: field })),
    defaultValues: { value: initial },
  });
  const { errors, isSubmitting } = form.formState;
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={form.handleSubmit(async ({ value }) => {
        if (await onSave(value)) onClose();
      })}
    >
      {children({ ...form.register('value'), error: errors.value?.message })}
      <Button type="submit" fullWidth loading={isSubmitting} loadingText="Saving…">
        Save changes
      </Button>
    </form>
  );
}
