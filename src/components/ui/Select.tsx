import { forwardRef } from 'react';
import * as RadixSelect from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { controlStyles } from '@/components/ui/Input';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  options: ReadonlyArray<SelectOption>;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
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
  { options, value, onChange, onBlur, name, disabled, size = 'md', className, ...trigger },
  ref,
) {
  return (
    <RadixSelect.Root value={value} onValueChange={onChange} name={name} disabled={disabled}>
      <RadixSelect.Trigger
        ref={ref}
        onBlur={onBlur}
        className={cn(
          controlStyles,
          'group flex items-center justify-between gap-2 text-left font-medium data-[state=open]:border-primary',
          size === 'sm' ? 'h-9 px-3 text-sm' : 'h-11 px-3 text-base md:text-sm',
          className,
        )}
        {...trigger}
      >
        <span className="truncate">
          <RadixSelect.Value />
        </span>
        <RadixSelect.Icon asChild>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-150 group-data-[state=open]:rotate-180" />
        </RadixSelect.Icon>
      </RadixSelect.Trigger>
      <RadixSelect.Portal>
        <RadixSelect.Content
          position="popper"
          sideOffset={6}
          collisionPadding={12}
          className="z-[60] max-h-[var(--radix-select-content-available-height)] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-raised duration-150 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <RadixSelect.Viewport className="p-1">
            {options.map((option) => (
              <RadixSelect.Item
                key={option.value}
                value={option.value}
                className="flex h-10 cursor-pointer select-none items-center justify-between gap-3 rounded-lg px-3 text-sm outline-none ring-0 ring-offset-0 data-[highlighted]:bg-primary-soft data-[highlighted]:text-accent-foreground data-[state=checked]:font-semibold"
              >
                <RadixSelect.ItemText>{option.label}</RadixSelect.ItemText>
                <RadixSelect.ItemIndicator>
                  <Check className="h-4 w-4" aria-hidden="true" />
                </RadixSelect.ItemIndicator>
              </RadixSelect.Item>
            ))}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  );
});
