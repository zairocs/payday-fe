import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Lock, Scale } from 'lucide-react';
import { formatMoney, minorToMajor, parseMajorToMinor, type BudgetMonth } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { refreshBudget } from '@/lib/api/refreshBudget';
import { fillTo100, isFull, roundPercent, totalOf } from '@/lib/split';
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
  buckets: BucketSummary[];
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
  percent: number | null;
  percentText: string;
  amountText: string;
  edited: boolean;
}

const percentText = (percent: number) => String(roundPercent(percent));

function SplitForm({
  onDone,
  month,
  buckets,
}: {
  onDone: () => void;
  month: BudgetMonth;
  buckets: BucketSummary[];
}) {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const { currency, incomeMinor } = month;
  const money = (minor: number) => formatMoney(minor, currency, user?.locale);
  const toMinor = (percent: number) => Math.round((incomeMinor * percent) / 100);
  const amountText = (percent: number) =>
    minorToMajor(toMinor(percent), currency).toLocaleString('en-US', { maximumFractionDigits: 2 });

  const [showErrors, setShowErrors] = useState(false);
  const [rows, setRows] = useState<Row[]>(() =>
    buckets.map((b) => ({
      id: b.id,
      name: b.name,
      locked: b.locked,
      spentMinor: b.spentMinor,
      percent: b.percentage,
      percentText: percentText(b.percentage),
      amountText: amountText(b.percentage),
      edited: false,
    })),
  );

  const invalid = rows.some((row) => row.percent === null);
  const total = totalOf(rows.map((row) => row.percent ?? 0));
  const full = !invalid && isFull(total);
  const gap = Math.abs(100 - total);

  const mutation = useMutation({
    // Filling a full split only settles hidden decimals, so the total is exactly 100.
    mutationFn: () => {
      const percents = fillTo100(rows.map((row) => ({ ...row, percent: row.percent ?? 0 })));
      return apiClient.updateSplit(
        rows.map((row, i) => ({ bucketId: row.id, percentage: percents[i]! })),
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
    const percent = parsePercent(text);
    edit(id, {
      percentText: text,
      percent,
      amountText: percent === null ? '' : amountText(percent),
    });
  }
  function editAmount(id: string, text: string) {
    const minor = parseAmount(text, currency);
    const percent = minor === null || minor > incomeMinor ? null : (minor / incomeMinor) * 100;
    edit(id, {
      amountText: text,
      percent,
      percentText: percent === null ? '' : percentText(percent),
    });
  }
  function fill() {
    const percents = fillTo100(rows.map((row) => ({ ...row, percent: row.percent ?? 0 })));
    setRows((all) =>
      all.map((row, i) => {
        const percent = percents[i]!;
        if (percent === row.percent) return row;
        return {
          ...row,
          percent,
          percentText: percentText(percent),
          amountText: amountText(percent),
        };
      }),
    );
  }
  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (full) mutation.mutate();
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
                {row.percent !== null && row.spentMinor > toMinor(row.percent) && (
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
                aria-invalid={row.percent === null}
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
                aria-invalid={row.percent === null}
                onChange={(e) => editAmount(row.id, e.target.value)}
              />
            </li>
          ))}
        </ul>
      </fieldset>
    );

  return (
    <form noValidate onSubmit={onSubmit}>
      <SplitBar parts={rows.map((row) => ({ percent: row.percent ?? 0, locked: row.locked }))} />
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
            <p className="money text-lg font-semibold leading-tight">{percentText(total)}% used</p>
            <p className="money text-sm text-muted-foreground">
              {invalid
                ? 'Check the marked fields.'
                : full
                  ? `All of ${money(incomeMinor)} is assigned.`
                  : `${money(toMinor(gap))} ${total < 100 ? 'left to assign' : 'too much'}`}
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
                ? 'Use percentages from 0 to 100, and amounts up to your salary.'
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

/** Blank counts as zero, so a bucket can be cleared. */
function parsePercent(text: string): number | null {
  const value = text.trim();
  if (value === '') return 0;
  if (!/^(\d+\.?\d{0,2}|\.\d{1,2})$/.test(value)) return null;
  return Number(value) <= 100 ? Number(value) : null;
}

function parseAmount(text: string, currency: string): number | null {
  const value = text.replace(/[,\s]/g, '');
  if (value === '') return 0;
  if (!/^(\d+\.?\d{0,2}|\.\d{1,2})$/.test(value)) return null;
  return parseMajorToMinor(value, currency);
}
