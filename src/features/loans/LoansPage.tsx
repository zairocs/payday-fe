import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowUpRight, Plus, Search } from 'lucide-react';
import {
  LoanDirection,
  LoanStatus,
  calculateLoanTotalsMinor,
  formatMoney,
  getLoanRemainingMinor,
  type Loan,
} from '@/domain';
import { apiClient } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/ChoiceGroup';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Input } from '@/components/ui/Input';
import { Meter } from '@/components/ui/Meter';
import { Money } from '@/components/ui/Money';
import { PageHeader } from '@/components/ui/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { StatStrip } from '@/components/ui/StatStrip';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { NewLoanDialog } from '@/features/loans/components/NewLoanDialog';
import { RepaymentDialog } from '@/features/loans/components/RepaymentDialog';

type Filter = 'ALL' | 'LENT' | 'BORROWED' | 'SETTLED';

const FILTERS: ReadonlyArray<{ value: Filter; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'LENT', label: 'Lent' },
  { value: 'BORROWED', label: 'Borrowed' },
  { value: 'SETTLED', label: 'Settled' },
];

function matches(loan: Loan, filter: Filter, search: string): boolean {
  if (filter === 'LENT' && loan.direction !== LoanDirection.LENT) return false;
  if (filter === 'BORROWED' && loan.direction !== LoanDirection.BORROWED) return false;
  if (filter === 'SETTLED' && loan.status !== LoanStatus.SETTLED) return false;
  const q = search.trim().toLowerCase();
  return !q || loan.person.toLowerCase().includes(q) || loan.note.toLowerCase().includes(q);
}

export function LoansPage() {
  const user = useAuthStore((s) => s.user);
  const [filter, setFilter] = useState<Filter>('ALL');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [repayLoan, setRepayLoan] = useState<Loan | null>(null);

  const {
    data: loans,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['loans', user?.id],
    queryFn: () => apiClient.listLoans(user!.id),
    enabled: Boolean(user),
  });
  const { data: buckets = [] } = useQuery({
    queryKey: ['buckets', user?.id],
    queryFn: () => apiClient.getBuckets(user!.id),
    enabled: Boolean(user),
  });

  if (isError) return <ErrorState title="Your loans didn’t load" onRetry={() => refetch()} />;
  if (!loans) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading loans">
        <Skeleton className="h-14" />
        <Skeleton className="h-24" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const currency = loans[0]?.currency ?? user?.currency ?? 'PKR';
  const locale = user?.locale ?? 'en-US';
  const { owedToYouMinor, youOweMinor } = calculateLoanTotalsMinor(loans);
  const visible = loans.filter((loan) => matches(loan, filter, search));
  const columns: Column<Loan>[] = [
    {
      header: 'Person',
      cell: (loan) => (
        <>
          <p className="break-words font-medium">{loan.person}</p>
          {loan.note && <p className="break-words text-muted-foreground">{loan.note}</p>}
        </>
      ),
    },
    { header: 'Type', cell: (loan) => <LoanType loan={loan} /> },
    {
      header: 'Date',
      className: 'whitespace-nowrap text-muted-foreground',
      cell: (loan) => loanDate(loan, locale),
    },
    {
      header: 'Repaid',
      className: 'w-[28%]',
      cell: (loan) => <Repaid loan={loan} locale={locale} />,
    },
    {
      header: 'Remaining',
      numeric: true,
      cell: (loan) => <Remaining loan={loan} locale={locale} />,
    },
    {
      header: 'Actions',
      hideHeader: true,
      className: 'w-px whitespace-nowrap pl-6 text-right',
      cell: (loan) =>
        loan.status === LoanStatus.OPEN && (
          <Button variant="soft" size="sm" onClick={() => setRepayLoan(loan)}>
            Record repayment
          </Button>
        ),
    },
  ];

  return (
    <div className="space-y-4 md:space-y-5">
      <PageHeader
        title="Loans"
        description="Money you’ve lent and borrowed."
        action={
          <Button fullWidth="mobile" onClick={() => setCreateOpen(true)} icon={Plus}>
            New loan
          </Button>
        }
      />

      <StatStrip
        label="Loan totals"
        stats={[
          {
            label: 'Owed to you',
            value: (
              <Money
                amountMinor={owedToYouMinor}
                currency={currency}
                locale={locale}
                className={cn(owedToYouMinor > 0 && 'text-success')}
              />
            ),
          },
          {
            label: 'You owe',
            value: (
              <Money
                amountMinor={youOweMinor}
                currency={currency}
                locale={locale}
                className={cn(youOweMinor > 0 && 'text-destructive')}
              />
            ),
          },
          {
            label: 'Net position',
            value: (
              <Money
                amountMinor={owedToYouMinor - youOweMinor}
                currency={currency}
                locale={locale}
              />
            ),
          },
          {
            label: 'Open loans',
            value: (
              <span className="figure">
                {loans.filter((l) => l.status === LoanStatus.OPEN).length}
              </span>
            ),
          },
        ]}
      />

      <Panel>
        {loans.length === 0 ? (
          <EmptyState
            title="No loans yet"
            description="Add money you’ve lent or borrowed to keep track of what’s still to be repaid."
          />
        ) : (
          <>
            <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <Segmented
                label="Show loans"
                hideLabel
                options={FILTERS}
                value={filter}
                onChange={setFilter}
              />
              <div className="sm:w-56">
                <Input
                  type="search"
                  icon={Search}
                  aria-label="Search by person or note"
                  placeholder="Person or note"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            {visible.length === 0 ? (
              <EmptyState
                title="No loans match"
                description="Try another name, or show all loans."
                action={
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setFilter('ALL');
                      setSearch('');
                    }}
                  >
                    Show all loans
                  </Button>
                }
              />
            ) : (
              <DataTable
                key={`${filter} ${search}`}
                label="Loans"
                columns={columns}
                rows={visible}
                rowKey={(loan) => loan.id}
                card={(loan) => (
                  <LoanCard loan={loan} locale={locale} onRepay={() => setRepayLoan(loan)} />
                )}
              />
            )}
          </>
        )}
      </Panel>

      <dl className="grid gap-x-10 gap-y-3 px-1 text-sm md:grid-cols-2">
        <div>
          <dt className="font-medium">When you lend</dt>
          <dd className="text-muted-foreground">
            The amount comes out of the bucket you choose. Each repayment goes back in.
          </dd>
        </div>
        <div>
          <dt className="font-medium">When you borrow</dt>
          <dd className="text-muted-foreground">
            It isn’t counted as income. Repayments you make come out of the bucket you choose.
          </dd>
        </div>
      </dl>

      <NewLoanDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        buckets={buckets}
        currency={currency}
      />
      <RepaymentDialog loan={repayLoan} onClose={() => setRepayLoan(null)} />
    </div>
  );
}

interface LoanCellProps {
  loan: Loan;
  locale: string;
}

function loanDate(loan: Loan, locale: string): string {
  return new Date(loan.createdAt).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function LoanType({ loan }: { loan: Loan }) {
  const lent = loan.direction === LoanDirection.LENT;
  const Icon = lent ? ArrowUpRight : ArrowDownLeft;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      {lent ? 'You lent' : 'You borrowed'}
    </span>
  );
}

function Repaid({ loan, locale }: LoanCellProps) {
  const money = (minor: number) => formatMoney(minor, loan.currency, locale);
  return (
    <>
      <Meter
        percent={(loan.repaidMinor / Math.max(1, loan.principalMinor)) * 100}
        label={`${loan.person}: share repaid`}
      />
      <p className="money mt-1.5 text-sm text-muted-foreground">
        {money(loan.repaidMinor)} of {money(loan.principalMinor)}
      </p>
    </>
  );
}

function Remaining({ loan, locale }: LoanCellProps) {
  if (loan.status === LoanStatus.SETTLED) return <StatusBadge tone="good">Settled</StatusBadge>;
  return (
    <>
      <p className="money font-semibold">
        {formatMoney(getLoanRemainingMinor(loan), loan.currency, locale)}
      </p>
      <p className="text-sm text-muted-foreground">
        {loan.direction === LoanDirection.LENT ? 'owed to you' : 'you owe'}
      </p>
    </>
  );
}

function LoanCard({ loan, locale, onRepay }: LoanCellProps & { onRepay: () => void }) {
  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="break-words font-semibold">{loan.person}</p>
          {loan.note && <p className="break-words text-sm">{loan.note}</p>}
          <p className="mt-0.5 text-sm text-muted-foreground">
            {loan.direction === LoanDirection.LENT ? 'You lent' : 'You borrowed'},{' '}
            {loanDate(loan, locale)}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <Remaining loan={loan} locale={locale} />
        </div>
      </div>
      <Repaid loan={loan} locale={locale} />
      {loan.status === LoanStatus.OPEN && (
        <Button variant="soft" fullWidth onClick={onRepay}>
          Record repayment
        </Button>
      )}
    </div>
  );
}
