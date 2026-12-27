import { Controller, useFieldArray, useFormContext } from 'react-hook-form';
import { Plus, Scale, Trash2 } from 'lucide-react';
import { BucketType } from '@/domain';
import { newBucketRow, totalPercent, type BucketRow } from '@/lib/buckets';
import { fillTo100, roundPercent } from '@/lib/split';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/shared/IconButton';
import { FieldError, SelectField, TextField } from '@/components/shared/Field';
import { SplitBar } from '@/components/shared/SplitBar';

const TYPE_OPTIONS = [
  { value: BucketType.SPEND, label: 'Spend' },
  { value: BucketType.LOCKED, label: 'Locked' },
];

/** Edits the `buckets` list of the form around it. Used in setup and settings. */
export function BucketFields() {
  const form = useFormContext<{ buckets: BucketRow[] }>();
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'buckets',
    keyName: 'key',
  });
  const { errors, dirtyFields } = form.formState;
  const buckets = form.watch('buckets');
  const total = roundPercent(totalPercent(buckets));
  const listError = errors.buckets?.root?.message ?? errors.buckets?.message;

  function fill() {
    const percents = fillTo100(
      buckets.map((b, i) => ({
        percent: Number(b.percentage) || 0,
        locked: b.type === BucketType.LOCKED,
        edited: Boolean(dirtyFields.buckets?.[i]?.percentage),
      })),
    );
    percents.forEach((percent, i) =>
      form.setValue(`buckets.${i}.percentage`, String(roundPercent(percent))),
    );
    form.clearErrors('buckets');
  }

  return (
    <div>
      <SplitBar
        parts={buckets.map((b) => ({
          percent: Number(b.percentage) || 0,
          locked: b.type === BucketType.LOCKED,
        }))}
      />
      <div className="mt-3 flex min-h-11 items-center justify-between text-sm">
        <span className="text-muted-foreground">Total must be 100%</span>
        <span className="flex items-center gap-3">
          {total !== 100 && (
            <Button variant="outline" size="sm" icon={Scale} onClick={fill}>
              Fill to 100%
            </Button>
          )}
          <span className="money text-base font-semibold" aria-live="polite">
            {total}%
          </span>
        </span>
      </div>
      <ul className="mt-3 divide-y border-y">
        {fields.map((field, i) => {
          const rowErrors = errors.buckets?.[i];
          return (
            <li
              key={field.key}
              className="grid grid-cols-[1fr_1fr_2.75rem] gap-x-3 gap-y-3 py-4 sm:grid-cols-[1fr_5.5rem_7.5rem_2.75rem]"
            >
              <div className="col-span-3 sm:col-span-1">
                <TextField
                  label="Bucket"
                  placeholder="Bucket name"
                  autoComplete="off"
                  error={rowErrors?.name?.message}
                  {...form.register(`buckets.${i}.name`)}
                />
              </div>
              <TextField
                label="Share, %"
                placeholder="0"
                inputMode="decimal"
                autoComplete="off"
                className="money"
                error={rowErrors?.percentage?.message}
                {...form.register(`buckets.${i}.percentage`)}
              />
              <Controller
                control={form.control}
                name={`buckets.${i}.type`}
                render={({ field: type }) => (
                  <SelectField label="Type" options={TYPE_OPTIONS} {...type} />
                )}
              />
              {/* Lines up with the fields, below their labels. */}
              <IconButton
                variant="ghost-destructive"
                className="mt-[1.6875rem] lg:h-11 lg:w-11"
                label={`Remove ${buckets[i]?.name || 'bucket'}`}
                disabled={fields.length === 1}
                onClick={() => remove(i)}
                icon={Trash2}
              />
            </li>
          );
        })}
      </ul>
      <Button
        variant="outline"
        size="sm"
        className="mt-4"
        icon={Plus}
        onClick={() =>
          append(newBucketRow(fields.length), { focusName: `buckets.${fields.length}.name` })
        }
      >
        Add bucket
      </Button>
      {listError && (
        <div role="alert">
          <FieldError id="buckets-error">
            {listError}
            {total !== 100 && ` They add up to ${total}% now.`}
          </FieldError>
        </div>
      )}
    </div>
  );
}
