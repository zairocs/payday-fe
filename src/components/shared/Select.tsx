import { forwardRef, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Select as SelectRoot,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { IconButton } from '@/components/shared/IconButton';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  options: ReadonlyArray<SelectOption>;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  /** Shown when nothing is chosen. */
  placeholder?: string;
  /** Shows an X inside the box that calls this. Leave it out when there is nothing to clear. */
  onClear?: () => void;
  /** Read out for the X, such as "Clear month". */
  clearLabel?: string;
  id?: string;
  name?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}

export const Select = forwardRef<HTMLButtonElement, SelectProps>(function Select(
  {
    options,
    value,
    onChange,
    onBlur,
    onClear,
    clearLabel = 'Clear',
    placeholder = 'Choose an option',
    name,
    disabled,
    size = 'md',
    className,
    ...trigger
  },
  ref,
) {
  const box = useRef<HTMLDivElement>(null);
  const select = (
    <SelectRoot value={value} onValueChange={onChange} name={name} disabled={disabled}>
      <SelectTrigger
        ref={ref}
        onBlur={onBlur}
        className={cn(size === 'sm' && 'h-9', className, onClear && '[&>span:first-child]:pr-9')}
        {...trigger}
      >
        <span className="truncate">
          <SelectValue placeholder={placeholder} />
        </span>
      </SelectTrigger>
      <SelectContent collisionPadding={12}>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </SelectRoot>
  );
  // Always wrapped, so the dropdown isn't rebuilt when the X comes and goes.
  return (
    <div ref={box} className="relative">
      {select}
      {onClear && !disabled && (
        // Beside the dropdown's button, not in it: a button can't hold another button.
        <div className="absolute inset-y-0 right-8 flex items-center">
          <IconButton
            size="icon-sm"
            icon={X}
            label={clearLabel}
            onClick={() => {
              onClear();
              // The X goes away, so keep keyboard focus on the dropdown.
              box.current?.querySelector<HTMLElement>('[role=combobox]')?.focus();
            }}
          />
        </div>
      )}
    </div>
  );
});
