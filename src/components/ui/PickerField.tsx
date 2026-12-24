import { forwardRef, useId, useRef, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatMonth } from '@/lib/date';
import { cn } from '@/lib/utils';
import { Button, IconButton } from '@/components/ui/Button';
import { FieldShell } from '@/components/ui/Field';
import { controlStyles } from '@/components/ui/Input';

interface PickerFieldProps {
  label: string;
  hint?: string;
  error?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
}

interface PickerShellProps extends Omit<PickerFieldProps, 'value' | 'onChange'> {
  /** The chosen value as text, or empty to show the placeholder. */
  text: string;
  placeholder: string;
  children: (close: () => void) => React.ReactNode;
}

const PickerShell = forwardRef<HTMLButtonElement, PickerShellProps>(function PickerShell(
  { label, hint, error, text, placeholder, onBlur, children },
  ref,
) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const content = useRef<HTMLDivElement>(null);

  return (
    <FieldShell {...{ id, label, hint, error }}>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          ref={ref}
          id={id}
          type="button"
          onBlur={onBlur}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? `${id}-message` : undefined}
          className={cn(
            controlStyles,
            'flex h-11 items-center justify-between gap-2 px-3 text-left text-base font-medium data-[state=open]:border-primary md:text-sm',
            !text && 'font-normal text-muted-foreground/80',
          )}
        >
          {text || placeholder}
          <CalendarDays className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            ref={content}
            align="start"
            sideOffset={6}
            collisionPadding={12}
            aria-label={label}
            onOpenAutoFocus={(e) => {
              // Start on the chosen value, not the first control in the panel.
              const current = content.current?.querySelector<HTMLElement>(
                '[data-cell][tabindex="0"]',
              );
              if (!current) return;
              e.preventDefault();
              current.focus();
            }}
            className="z-[60] w-[19rem] rounded-xl border bg-popover p-3 text-popover-foreground shadow-raised outline-none duration-150 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
          >
            {children(() => setOpen(false))}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </FieldShell>
  );
});

interface Cell {
  value: string;
  text: string;
  /** Full name for screen readers. */
  label: string;
  disabled?: boolean;
}

interface PickerGridProps {
  cells: Cell[];
  value: string;
  onPick: (value: string) => void;
  /** Written out in full so Tailwind can find it. */
  className: 'grid-cols-4' | 'grid-cols-7';
}

/** One tab stop; the arrow keys move between cells. */
function PickerGrid({ cells, value, onPick, className }: PickerGridProps) {
  const columns = className === 'grid-cols-7' ? 7 : 4;
  const enabled = cells.filter((cell) => !cell.disabled);
  const start = enabled.find((cell) => cell.value === value) ?? enabled[0];

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const steps: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -columns,
      ArrowDown: columns,
    };
    const step = steps[e.key];
    if (!step) return;
    e.preventDefault();
    const buttons = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[data-cell]'));
    const next = buttons[buttons.indexOf(document.activeElement as HTMLButtonElement) + step];
    if (next && !next.disabled) next.focus();
  }

  return (
    <div role="group" onKeyDown={onKeyDown} className={cn('grid gap-1', className)}>
      {cells.map((cell) => (
        <Button
          key={cell.value}
          data-cell=""
          variant={cell.value === value ? 'primary' : 'ghost'}
          size="none"
          tabIndex={cell === start ? 0 : -1}
          aria-label={cell.label}
          aria-pressed={cell.value === value}
          disabled={cell.disabled}
          onClick={() => onPick(cell.value)}
          className={cn(
            'money h-10 text-sm font-medium disabled:opacity-35',
            cell.value !== value && 'text-foreground',
          )}
        >
          {cell.text}
        </Button>
      ))}
    </div>
  );
}

interface MonthFieldProps extends PickerFieldProps {
  /** Earliest month that can be chosen, as YYYY-MM. */
  min?: string;
  locale?: string;
}

/** Picks a month as YYYY-MM. */
export const MonthField = forwardRef<HTMLButtonElement, MonthFieldProps>(function MonthField(
  { value, onChange, min = '', locale = 'en-US', ...field },
  ref,
) {
  return (
    <PickerShell
      ref={ref}
      text={value && formatMonth(value, locale)}
      placeholder="Choose a month"
      {...field}
    >
      {(close) => (
        <MonthPanel
          value={value}
          min={min}
          locale={locale}
          onPick={(month) => {
            onChange(month);
            close();
          }}
        />
      )}
    </PickerShell>
  );
});

interface MonthPanelProps {
  value: string;
  min: string;
  locale: string;
  onPick: (month: string) => void;
}

function MonthPanel({ value, min, locale, onPick }: MonthPanelProps) {
  const [year, setYear] = useState(() =>
    Number((value || min).slice(0, 4) || new Date().getFullYear()),
  );
  const cells = Array.from({ length: 12 }, (_, i): Cell => {
    const month = `${year}-${String(i + 1).padStart(2, '0')}`;
    return {
      value: month,
      text: new Date(Date.UTC(year, i, 1)).toLocaleDateString(locale, {
        month: 'short',
        timeZone: 'UTC',
      }),
      label: formatMonth(month, locale),
      disabled: month < min,
    };
  });
  return (
    <>
      <div className="mb-2 flex items-center justify-between">
        <IconButton
          size="icon-sm"
          icon={ChevronLeft}
          label="Previous year"
          disabled={year <= Number(min.slice(0, 4))}
          onClick={() => setYear(year - 1)}
        />
        <p className="money font-semibold" aria-live="polite">
          {year}
        </p>
        <IconButton
          size="icon-sm"
          icon={ChevronRight}
          label="Next year"
          onClick={() => setYear(year + 1)}
        />
      </div>
      <PickerGrid cells={cells} value={value} onPick={onPick} className="grid-cols-4" />
    </>
  );
}

const DAYS = Array.from({ length: 28 }, (_, i): Cell => {
  const day = String(i + 1);
  return { value: day, text: day, label: `Day ${day}` };
});

/** Picks a day that exists in every month, 1 to 28. */
export const DayOfMonthField = forwardRef<HTMLButtonElement, PickerFieldProps>(
  function DayOfMonthField({ value, onChange, ...field }, ref) {
    return (
      <PickerShell
        ref={ref}
        text={value && `Day ${value} of each month`}
        placeholder="Choose a day"
        {...field}
      >
        {(close) => (
          <PickerGrid
            cells={DAYS}
            value={value}
            className="grid-cols-7"
            onPick={(day) => {
              onChange(day);
              close();
            }}
          />
        )}
      </PickerShell>
    );
  },
);
