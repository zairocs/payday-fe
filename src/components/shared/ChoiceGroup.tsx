import { useId } from 'react';
import { Lock } from 'lucide-react';
import { BucketType, type Bucket } from '@/domain';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { FieldError } from '@/components/shared/Field';
import { cn } from '@/lib/utils';

/** A radio button shown as its whole label. The radio itself stays for keyboards and screen readers. */
const CHOICE =
  'relative cursor-pointer rounded-md border transition-colors [[data-input=keyboard]_&]:has-[:focus-visible]:ring-2 [[data-input=keyboard]_&]:has-[:focus-visible]:ring-ring';

interface SegmentedProps<T extends string> {
  label: string;
  hideLabel?: boolean;
  hint?: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/** Radio buttons that look like one segmented control. */
export function Segmented<T extends string>({
  label,
  hideLabel,
  hint,
  options,
  value,
  onChange,
  className,
}: SegmentedProps<T>) {
  const id = useId();
  return (
    <div className={cn('min-w-0', className)}>
      <p id={id} className={hideLabel ? 'sr-only' : 'mb-1.5 text-sm font-medium'}>
        {label}
      </p>
      <RadioGroup
        aria-labelledby={id}
        value={value}
        onValueChange={(next) => onChange(next as T)}
        className="flex gap-0 rounded-lg bg-muted p-1"
      >
        {options.map((option) => (
          <Label
            key={option.value}
            className={cn(
              CHOICE,
              'flex-1 whitespace-nowrap border-transparent px-2 py-2.5 text-center text-muted-foreground hover:text-foreground has-[[data-state=checked]]:border-border has-[[data-state=checked]]:bg-surface has-[[data-state=checked]]:text-foreground sm:px-3',
            )}
          >
            <RadioGroupItem value={option.value} className="sr-only" />
            {option.label}
          </Label>
        ))}
      </RadioGroup>
      {hint && <p className="mt-1.5 text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}

interface BucketPickerProps {
  label?: string;
  buckets: ReadonlyArray<Pick<Bucket, 'id' | 'name' | 'type'>>;
  value: string;
  onChange: (bucketId: string) => void;
  /** What each bucket has left, shown under its name. */
  left?: (bucketId: string) => { text: string; over: boolean } | undefined;
  hint?: string;
  error?: string;
}

export function BucketPicker({
  label = 'Bucket',
  buckets,
  value,
  onChange,
  left,
  hint,
  error,
}: BucketPickerProps) {
  const id = useId();
  const messageId = `${id}-message`;
  return (
    <div className="min-w-0">
      <p id={id} className="mb-1.5 text-sm font-medium">
        {label}
      </p>
      <RadioGroup
        aria-labelledby={id}
        aria-describedby={error || hint ? messageId : undefined}
        value={value}
        onValueChange={onChange}
        className={left ? 'grid-cols-2' : 'flex flex-wrap'}
      >
        {buckets.map((bucket) => {
          const amount = left?.(bucket.id);
          return (
            <Label
              key={bucket.id}
              className={cn(
                CHOICE,
                'min-w-0 border-input bg-surface px-3 leading-normal hover:bg-muted has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary-soft has-[[data-state=checked]]:text-accent-foreground',
                left ? 'block py-2' : 'inline-flex h-11 items-center lg:h-10',
              )}
            >
              <RadioGroupItem value={bucket.id} className="sr-only" />
              <span className="flex min-w-0 items-center gap-2">
                <span className="min-w-0 break-words">{bucket.name}</span>
                {bucket.type === BucketType.LOCKED && (
                  <>
                    <Lock className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="sr-only">(locked)</span>
                  </>
                )}
              </span>
              {amount && (
                <span
                  className={cn(
                    'money block break-words text-xs font-normal',
                    amount.over ? 'text-destructive' : 'text-muted-foreground',
                  )}
                >
                  {amount.text}
                </span>
              )}
            </Label>
          );
        })}
      </RadioGroup>
      {error ? (
        <FieldError id={messageId}>{error}</FieldError>
      ) : (
        hint && (
          <p id={messageId} className="mt-1.5 text-sm text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
