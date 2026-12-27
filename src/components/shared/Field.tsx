import { forwardRef, useId, useState } from 'react';
import { CircleAlert, Eye, EyeOff } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { IconButton } from '@/components/shared/IconButton';
import { InputGroup, type InputGroupProps } from '@/components/shared/InputGroup';
import { Select, type SelectProps } from '@/components/shared/Select';

interface FieldText {
  label: string;
  optional?: boolean;
  hint?: string;
  error?: string;
}

interface FieldShellProps extends FieldText {
  id: string;
  /** Shown at the end of the label row, such as a help link. */
  action?: React.ReactNode;
  children: React.ReactNode;
}

/** Label, control and message, laid out the same way for every field. */
export function FieldShell({
  id,
  label,
  optional,
  hint,
  error,
  action,
  children,
}: FieldShellProps) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-4 text-sm">
        <Label htmlFor={id}>
          {label}
          {optional && <span className="font-normal text-muted-foreground"> (optional)</span>}
        </Label>
        {action}
      </div>
      {children}
      {error ? (
        <FieldError id={`${id}-message`}>{error}</FieldError>
      ) : (
        hint && (
          <p id={`${id}-message`} className="mt-1.5 text-sm text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

export function FieldError({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <p id={id} className="mt-1.5 flex items-start gap-1.5 text-sm font-medium text-destructive">
      <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      {children}
    </p>
  );
}

type TextFieldProps = Omit<InputGroupProps, 'id'> & FieldText & Pick<FieldShellProps, 'action'>;

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, optional, hint, error, action, ...props },
  ref,
) {
  const id = useId();
  return (
    <FieldShell {...{ id, label, optional, hint, error, action }}>
      <InputGroup
        ref={ref}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? `${id}-message` : undefined}
        {...props}
      />
    </FieldShell>
  );
});

/** Amount entry. A text input with a decimal keypad, so commas can be typed or pasted. */
export const MoneyField = forwardRef<HTMLInputElement, TextFieldProps & { currency: string }>(
  function MoneyField({ currency, ...props }, ref) {
    return (
      <TextField
        ref={ref}
        type="text"
        inputMode="decimal"
        inputSize="lg"
        autoComplete="off"
        placeholder="0.00"
        leading={currency}
        {...props}
      />
    );
  },
);

export const PasswordField = forwardRef<HTMLInputElement, TextFieldProps>(
  function PasswordField(props, ref) {
    const [visible, setVisible] = useState(false);
    return (
      <TextField
        ref={ref}
        {...props}
        type={visible ? 'text' : 'password'}
        trailing={
          <IconButton
            size="icon-sm"
            icon={visible ? EyeOff : Eye}
            label={visible ? 'Hide password' : 'Show password'}
            onClick={() => setVisible((v) => !v)}
          />
        }
      />
    );
  },
);

/** Works with react-hook-form through `<Controller>`: spread `field` onto it. */
export const SelectField = forwardRef<HTMLButtonElement, Omit<SelectProps, 'id'> & FieldText>(
  function SelectField({ label, optional, hint, error, ...props }, ref) {
    const id = useId();
    return (
      <FieldShell {...{ id, label, optional, hint, error }}>
        <Select
          ref={ref}
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? `${id}-message` : undefined}
          {...props}
        />
      </FieldShell>
    );
  },
);
