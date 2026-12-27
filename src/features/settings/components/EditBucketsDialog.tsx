import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import type { Bucket } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { refreshBudget } from '@/lib/api/refreshBudget';
import { bucketRowsField } from '@/lib/buckets';
import { roundPercent } from '@/lib/split';
import { useAuthStore } from '@/store/authStore';
import { BucketFields } from '@/components/BucketFields';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/shared/Field';
import { Modal } from '@/components/shared/Modal';

interface EditBucketsDialogProps {
  open: boolean;
  onClose: () => void;
  buckets: Bucket[];
}

export function EditBucketsDialog({ open, onClose, buckets }: EditBucketsDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Edit buckets"
      description="Changes apply to this month and future salaries."
    >
      <EditBucketsForm buckets={buckets} onDone={onClose} />
    </Modal>
  );
}

const schema = z.object({ buckets: bucketRowsField });
type FormValues = z.infer<typeof schema>;

const percentText = (bucket: Bucket) => String(roundPercent(bucket.percentage));

function EditBucketsForm({ buckets, onDone }: { buckets: Bucket[]; onDone: () => void }) {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [moves, setMoves] = useState<Record<string, string>>({});
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      buckets: buckets.map((b) => ({
        bucketId: b.id,
        name: b.name,
        percentage: percentText(b),
        type: b.type,
        color: b.color,
        isDefaultSinking: b.isDefaultSinking,
      })),
    },
  });

  const rows = form.watch('buckets');
  const removed = buckets.filter((b) => !rows.some((row) => row.bucketId === b.id));
  /** The chosen bucket if it's still there, or else the first of the same type. */
  const moveTo = (bucket: Bucket) =>
    (
      rows.find((row) => row.bucketId === moves[bucket.id]) ??
      rows.find((row) => row.type === bucket.type) ??
      rows[0]
    )?.bucketId ?? '';

  const mutation = useMutation({
    mutationFn: ({ buckets: next }: FormValues) => {
      // Shares can carry more decimals than are shown. If none changed, keep them exactly.
      const exact = new Map(buckets.map((b) => [b.id, b]));
      const sameShares =
        next.length === buckets.length &&
        next.every((row) => {
          const before = exact.get(row.bucketId);
          return before && percentText(before) === row.percentage;
        });
      return apiClient.updateBuckets(
        user!.id,
        next.map((row) => ({
          ...row,
          id: row.bucketId,
          percentage: sameShares ? exact.get(row.bucketId)!.percentage : Number(row.percentage),
        })),
        Object.fromEntries(removed.map((b) => [b.id, moveTo(b)])),
      );
    },
    onSuccess: () => {
      refreshBudget(
        queryClient,
        user?.id,
        'buckets',
        'loans',
        'recurring',
        'sinkingFunds',
        'waitQueue',
      );
      toast.success('Buckets saved');
      onDone();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <FormProvider {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
        className="space-y-5"
      >
        <BucketFields />
        {removed.map((bucket) => (
          <SelectField
            key={bucket.id}
            label={`Move everything in ${bucket.name} to`}
            hint="This month’s expenses, and any bills, loans, funds and waiting items."
            options={rows.map((row) => ({ value: row.bucketId, label: row.name || 'New bucket' }))}
            value={moveTo(bucket)}
            onChange={(id) => setMoves((all) => ({ ...all, [bucket.id]: id }))}
          />
        ))}
        <Button type="submit" fullWidth loading={mutation.isPending} loadingText="Saving…">
          Save buckets
        </Button>
      </form>
    </FormProvider>
  );
}
