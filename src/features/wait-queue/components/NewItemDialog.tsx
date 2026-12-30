import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { BucketType, parseMajorToMinor, type Bucket } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { reload } from '@/lib/api/reload';
import { amountField, bucketField } from '@/lib/validation';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { BucketPicker } from '@/components/shared/ChoiceGroup';
import { MoneyField, TextField } from '@/components/shared/Field';
import { Modal } from '@/components/shared/Modal';

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter what you want to buy.')
    .max(60, 'Keep the name under 60 characters.'),
  price: amountField,
  bucketId: bucketField,
});
type FormValues = z.infer<typeof schema>;

interface NewItemDialogProps {
  open: boolean;
  onClose: () => void;
  buckets: Bucket[];
  currency: string;
}

export function NewItemDialog({ open, onClose, ...rest }: NewItemDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add to wait queue"
      description="Give it 7 days, then decide."
    >
      <NewItemForm onDone={onClose} {...rest} />
    </Modal>
  );
}

function NewItemForm({
  onDone,
  buckets,
  currency,
}: {
  onDone: () => void;
  buckets: Bucket[];
  currency: string;
}) {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      price: '',
      bucketId: (buckets.find((b) => b.type === BucketType.SPEND) ?? buckets[0])?.id ?? '',
    },
  });
  const { errors } = form.formState;

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      apiClient.createWaitItem({
        name: values.name,
        priceMinor: parseMajorToMinor(values.price, currency),
        bucketId: values.bucketId,
      }),
    onSuccess: () => {
      reload(queryClient, ['waitQueue', user?.id]);
      toast.success('Added to wait queue');
      onDone();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      className="space-y-5"
    >
      <TextField
        label="What do you want to buy?"
        placeholder="Headphones"
        autoFocus
        error={errors.name?.message}
        {...form.register('name')}
      />
      <MoneyField
        label="Price"
        currency={currency}
        error={errors.price?.message}
        {...form.register('price')}
      />
      <BucketPicker
        buckets={buckets}
        value={form.watch('bucketId')}
        onChange={(id) =>
          form.setValue('bucketId', id, { shouldDirty: true, shouldValidate: true })
        }
        hint="If you buy it, the price comes out of this bucket."
        error={errors.bucketId?.message}
      />
      <Button type="submit" fullWidth loading={mutation.isPending} loadingText="Adding…">
        Add to wait queue
      </Button>
    </form>
  );
}
