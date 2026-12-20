import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  CartesianGrid,
  Legend,
} from 'recharts';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/authStore';

const COLORS = ['#0ea5e9', '#10b981', '#6366f1', '#f59e0b', '#ec4899', '#8b5cf6', '#f97316'];

export function ReportsPage() {
  const user = useAuthStore((s) => s.user);
  const { data } = useQuery({
    queryKey: ['reports', user?.id],
    queryFn: () => apiClient.getReportsData(user!.id),
    enabled: Boolean(user),
  });

  const allocations = data?.allocations ?? [];
  const expenses = data?.expenses ?? [];

  const plannedVsSpent = allocations.map((a) => {
    const spent = expenses
      .filter((e) => e.budgetMonthId === a.budgetMonthId && e.bucketId === a.bucketId)
      .reduce((sum, e) => sum + e.amountMinor, 0);
    return {
      name: a.bucketName,
      planned: Number((a.allocatedMinor / 100).toFixed(2)),
      spent: Number((Math.max(0, spent) / 100).toFixed(2)),
    };
  });

  const shareData = plannedVsSpent.filter((d) => d.spent > 0);

  const dailyMap = new Map<string, number>();
  for (const e of expenses) {
    if (e.amountMinor > 0) {
      const day = e.occurredAt.slice(0, 10);
      dailyMap.set(day, (dailyMap.get(day) ?? 0) + e.amountMinor / 100);
    }
  }
  const dailyTrend = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, amount]) => ({ date, amount: Number(amount.toFixed(2)) }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Reports</h1>
        <p className="text-sm text-muted-foreground">
          Visual breakdown of planned vs spent, daily trend, and bucket share.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border bg-card p-4 space-y-3">
          <h2 className="font-semibold text-sm">Planned vs spent per bucket</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={plannedVsSpent}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="planned" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                <Bar dataKey="spent" fill="#f97316" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-4 space-y-3">
          <h2 className="font-semibold text-sm">Spending share by bucket</h2>
          <div className="h-64">
            {shareData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
                No spending data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={shareData}
                    dataKey="spent"
                    nameKey="name"
                    innerRadius={50}
                    outerRadius={85}
                    paddingAngle={2}
                  >
                    {shareData.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-xl border bg-card p-4 space-y-3 lg:col-span-2">
          <h2 className="font-semibold text-sm">Daily spending trend</h2>
          <div className="h-64">
            {dailyTrend.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
                Log expenses to see your daily trend.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyTrend}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="amount"
                    stroke="#10b981"
                    fill="#10b981"
                    fillOpacity={0.2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
