import { useQuery } from '@tanstack/react-query';
import { formatMoney } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/authStore';

export function ExpensesPage() {
  const user = useAuthStore((s) => s.user);
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', user?.id],
    queryFn: () => apiClient.getDashboard(user!.id),
    enabled: Boolean(user?.id),
  });

  if (isLoading || !data || !user) {
    return <div className="p-4 text-sm text-muted-foreground">Loading expenses...</div>;
  }

  const bucketNames = new Map(data.buckets.map((b) => [b.id, b.name]));

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Expenses</h1>
      {data.expenses.length === 0 ? (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
          No expenses logged for this budget month yet.
        </div>
      ) : (
        <div className="rounded-xl border bg-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th className="p-3">Note</th>
                <th className="p-3">Bucket</th>
                <th className="p-3">Date (UTC)</th>
                <th className="p-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.expenses.map((exp) => (
                <tr key={exp.id}>
                  <td className="p-3 font-medium">{exp.note || '—'}</td>
                  <td className="p-3 text-muted-foreground">{bucketNames.get(exp.bucketId) ?? '—'}</td>
                  <td className="p-3 text-muted-foreground">{exp.occurredAt.slice(0, 10)}</td>
                  <td className="p-3 text-right font-semibold tabular-nums">
                    {formatMoney(exp.amountMinor, exp.currency, user.locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
