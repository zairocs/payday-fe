import { useId } from 'react';
import { Lock } from 'lucide-react';
import { BucketType, type Bucket } from '@/domain';
import { FieldError } from '@/components/ui/Field';
import { cn } from '@/lib/utils';

interface SegmentedProps<T extends string> {
  label: string;
  hideLabel?: boolean;
  hint?: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/** Native radios under a segmented look, so arrow keys and screen readers work as expected. */
export function Segmented<T extends string>({
  label,
  hideLabel,
  hint,
  options,
  value,
  onChange,
  className,
}: SegmentedProps<T>) {
  const name = useId();
  return (
    <fieldset className={className}>
      <legend className={hideLabel ? 'sr-only' : 'mb-1.5 text-sm font-medium'}>{label}</legend>
      <div className="flex rounded-lg bg-muted p-1">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              'flex-1 cursor-pointer whitespace-nowrap rounded-md px-3 py-2 text-center text-sm font-medium transition-colors [[data-input=keyboard]_&]:has-[:focus-visible]:ring-2 [[data-input=keyboard]_&]:has-[:focus-visible]:ring-ring',
              value === option.value
                ? 'bg-surface text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
      {hint && <p className="mt-1.5 text-sm text-muted-foreground">{hint}</p>}
    </fieldset>
  );
}

interface BucketPickerProps {
  buckets: Bucket[];
  value: string;
  onChange: (bucketId: string) => void;
  hint?: string;
  error?: string;
}

export function BucketPicker({ buckets, value, onChange, hint, error }: BucketPickerProps) {
  const name = useId();
  const messageId = `${name}-message`;
  return (
    <fieldset aria-describedby={error || hint ? messageId : undefined}>
      <legend className="mb-1.5 text-sm font-medium">Bucket</legend>
      <div className="flex flex-wrap gap-2">
        {buckets.map((bucket) => (
          <label
            key={bucket.id}
            className={cn(
              'inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors [[data-input=keyboard]_&]:has-[:focus-visible]:ring-2 [[data-input=keyboard]_&]:has-[:focus-visible]:ring-ring',
              value === bucket.id
                ? 'border-primary bg-primary-soft text-accent-foreground ring-1 ring-primary'
                : 'border-input bg-surface hover:bg-muted',
            )}
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              value={bucket.id}
              checked={value === bucket.id}
              onChange={() => onChange(bucket.id)}
            />
            {bucket.name}
            {bucket.type === BucketType.LOCKED && (
              <>
                <Lock className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
                <span className="sr-only">(locked)</span>
              </>
            )}
          </label>
        ))}
      </div>
      {error ? (
        <FieldError id={messageId}>{error}</FieldError>
      ) : (
        hint && (
          <p id={messageId} className="mt-1.5 text-sm text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </fieldset>
  );
}
