import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Lock, Scale } from 'lucide-react';
import { formatMoney, minorToMajor, parseMajorToMinor, type BudgetMonth } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { refreshBudget } from '@/lib/api/refreshBudget';
import { fillTo, percentsOf, roundPercent, totalOf } from '@/lib/split';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/shared/Field';
import { InputGroup } from '@/components/shared/InputGroup';
import { Modal } from '@/components/shared/Modal';
import { SplitBar } from '@/components/shared/SplitBar';
import { StatusBadge } from '@/components/shared/StatusBadge';
import type { BucketSummary } from '@/features/dashboard/summary';

interface SplitDialogProps {
  open: boolean;
  onClose: () => void;
  month: BudgetMonth;
  /** With each bucket's part of the salary, without money moved in or out. */
  buckets: Array<BucketSummary & { salaryMinor: number }>;
}

export function SplitDialog({ open, onClose, month, buckets }: SplitDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Adjust split"
      description="Change a percentage or an amount. It applies to this month and future salaries."
    >
      <SplitForm onDone={onClose} month={month} buckets={buckets} />
    </Modal>
  );
}

interface Row {
  id: string;
  name: string;
  locked: boolean;
  spentMinor: number;
  /** Null while the text isn't a usable number. */
  amountMinor: number | null;
  percentText: string;
  amountText: string;
  error: string | null;
  edited: boolean;
  /** The percentage was typed, not the amount, so rounding may still change the amount. */
  byPercent: boolean;
}

function SplitForm({
  onDone,
  month,
  buckets,
}: Omit<SplitDialogProps, 'open' | 'onClose'> & { onDone: () => void }) {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const { currency, incomeMinor } = month;
  const money = (minor: number) => formatMoney(minor, currency, user?.locale);
  const percentText = (minor: number) => String(roundPercent((minor / incomeMinor) * 100));
  const amountText = (minor: number) =>
    minorToMajor(minor, currency).toLocaleString('en-US', { maximumFractionDigits: 2 });

  const [showErrors, setShowErrors] = useState(false);
  const [rows, setRows] = useState<Row[]>(() =>
    buckets.map((b) => ({
      id: b.id,
      name: b.name,
      locked: b.locked,
      spentMinor: b.spentMinor,
      amountMinor: b.salaryMinor,
      percentText: String(b.percentage),
      amountText: amountText(b.salaryMinor),
      error: null,
      edited: false,
      byPercent: false,
    })),
  );

  const invalid = rows.some((row) => row.amountMinor === null);
  const total = totalOf(rows.map((row) => row.amountMinor ?? 0));
  const amounts = invalid ? null : settle(rows, incomeMinor);
  const full = amounts !== null;

  const mutation = useMutation({
    mutationFn: (exact: number[]) => {
      const percents = percentsOf(exact);
      return apiClient.updateSplit(
        rows.map((row, i) => ({
          bucketId: row.id,
          percentage: percents[i]!,
          amountMinor: exact[i]!,
        })),
      );
    },
    onSuccess: () => {
      refreshBudget(queryClient, user?.id, 'buckets');
      toast.success('Split saved');
      onDone();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function edit(id: string, change: Partial<Row>) {
    setRows((all) => all.map((row) => (row.id === id ? { ...row, ...change, edited: true } : row)));
  }
  function editPercent(id: string, text: string) {
    const value = parseNumber(text);
    const error = numberError(text) ?? (value! > 100 ? 'A share can’t be more than 100%.' : null);
    const amountMinor = error ? null : Math.round((incomeMinor * value!) / 100);
    edit(id, {
      percentText: text,
      amountMinor,
      amountText: amountMinor === null ? '' : amountText(amountMinor),
      error,
      byPercent: true,
    });
  }
  function editAmount(id: string, text: string) {
    const value = parseNumber(text);
    const minor = parseMajorToMinor(value ?? 0, currency);
    const error =
      numberError(text) ??
      (minor > incomeMinor ? 'An amount can’t be more than your salary.' : null);
    edit(id, {
      amountText: text,
      amountMinor: error ? null : minor,
      percentText: error ? '' : percentText(minor),
      error,
      byPercent: false,
    });
  }
  function fill() {
    const filled = fillTo(
      incomeMinor,
      rows.map((row) => ({ ...row, part: row.amountMinor ?? 0 })),
    );
    setRows((all) =>
      all.map((row, i) => {
        const amountMinor = filled[i]!;
        if (amountMinor === row.amountMinor) return row;
        return {
          ...row,
          amountMinor,
          percentText: percentText(amountMinor),
          amountText: amountText(amountMinor),
        };
      }),
    );
  }
  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (amounts) mutation.mutate(amounts);
    else setShowErrors(true);
  }

  const group = (title: string, items: Row[]) =>
    items.length > 0 && (
      <fieldset>
        <legend className="flex items-center gap-1.5 text-sm text-muted-foreground">
          {title === 'Locked' && <Lock className="h-3.5 w-3.5" aria-hidden="true" />}
          {title}
        </legend>
        <ul className="divide-y">
          {items.map((row) => (
            <li
              key={row.id}
              className="grid grid-cols-[6rem_1fr] items-center gap-x-3 gap-y-2 py-3 sm:grid-cols-[1fr_6rem_11rem]"
            >
              <div className="col-span-2 min-w-0 sm:col-span-1">
                <p className="break-words font-medium">{row.name}</p>
                {row.amountMinor !== null && row.spentMinor > row.amountMinor && (
                  <StatusBadge tone="critical">{money(row.spentMinor)} already spent</StatusBadge>
                )}
              </div>
              <InputGroup
                aria-label={`${row.name}, percent`}
                placeholder="0"
                inputMode="decimal"
                autoComplete="off"
                className="money pr-8 text-right"
                trailing={
                  <span className="pointer-events-none pr-2 text-sm text-muted-foreground">%</span>
                }
                value={row.percentText}
                aria-invalid={row.error !== null}
                aria-describedby={row.error ? `${row.id}-error` : undefined}
                onChange={(e) => editPercent(row.id, e.target.value)}
              />
              <InputGroup
                aria-label={`${row.name}, amount`}
                placeholder="0.00"
                inputMode="decimal"
                autoComplete="off"
                className="money text-right"
                leading={currency}
                value={row.amountText}
                aria-invalid={row.error !== null}
                aria-describedby={row.error ? `${row.id}-error` : undefined}
                onChange={(e) => editAmount(row.id, e.target.value)}
              />
              {row.error && (
                <div role="alert" className="col-span-full sm:text-right">
                  <FieldError id={`${row.id}-error`}>{row.error}</FieldError>
                </div>
              )}
            </li>
          ))}
        </ul>
      </fieldset>
    );

  return (
    <form noValidate onSubmit={onSubmit}>
      <SplitBar
        parts={rows.map((row) => ({
          percent: ((row.amountMinor ?? 0) / incomeMinor) * 100,
          locked: row.locked,
        }))}
      />
      <div className="mt-5 space-y-4">
        {group(
          'To spend',
          rows.filter((row) => !row.locked),
        )}
        {group(
          'Locked',
          rows.filter((row) => row.locked),
        )}
      </div>

      {/* Covers the dialog's own bottom padding, so rows don't show underneath. */}
      <div className="sticky bottom-[calc(-1*var(--pad))] -mx-5 mb-[calc(-1*var(--pad))] border-t bg-popover px-5 pb-[var(--pad)] pt-4 [--pad:max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="flex min-h-11 items-center justify-between gap-4">
          <div aria-live="polite">
            <p className="money text-lg font-semibold leading-tight">
              {full ? 100 : percentText(total)}% used
            </p>
            <p className="money text-sm text-muted-foreground">
              {invalid
                ? 'Check the marked fields.'
                : full
                  ? `All of ${money(incomeMinor)} is assigned.`
                  : `${money(Math.abs(incomeMinor - total))} ${total < incomeMinor ? 'left to assign' : 'too much'}`}
            </p>
          </div>
          {!full && !invalid && (
            <Button variant="outline" size="sm" icon={Scale} onClick={fill}>
              Fill to 100%
            </Button>
          )}
        </div>
        {showErrors && !full && (
          <div role="alert">
            <FieldError id="split-error">
              {invalid
                ? 'Fix the marked fields first.'
                : 'The split must add up to 100%. Press Fill to 100% to share out the difference.'}
            </FieldError>
          </div>
        )}
        <Button
          type="submit"
          fullWidth
          className="mt-3"
          loading={mutation.isPending}
          loadingText="Saving…"
        >
          Save split
        </Button>
      </div>
    </form>
  );
}

/**
 * The amounts to save, or null while they don't add up to the salary. Percentages that add up to
 * 100 can be a little off in money, so the largest one typed as a percentage takes the difference.
 */
function settle(rows: Row[], incomeMinor: number): number[] | null {
  const amounts = rows.map((row) => row.amountMinor ?? 0);
  const left = incomeMinor - totalOf(amounts);
  if (left === 0) return amounts;
  const percents = rows.map((row) => Number(row.percentText) || 0);
  if (roundPercent(totalOf(percents)) !== 100) return null;
  const typed = rows.flatMap((row, i) => (row.byPercent ? [i] : []));
  if (typed.length === 0) return null;
  const largest = typed.reduce((a, b) => (amounts[b]! > amounts[a]! ? b : a));
  amounts[largest]! += left;
  return amounts[largest]! < 0 ? null : amounts;
}

/** Blank counts as zero, so a bucket can be cleared. Null if it isn't a number. */
function parseNumber(text: string): number | null {
  const value = text.replace(/[,\s]/g, '');
  if (value === '') return 0;
  return /^(\d+\.?\d*|\.\d+)$/.test(value) ? Number(value) : null;
}

function numberError(text: string): string | null {
  if (parseNumber(text) === null) return 'Enter a number.';
  return /\.\d{3,}\s*$/.test(text) ? 'Use at most two decimal places.' : null;
}
