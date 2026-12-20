import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { SUGGESTED_BUCKET_TEMPLATE, BucketType } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { createIdempotencyKey } from '@/lib/api/types';
import { useAuthStore } from '@/store/authStore';

export function OnboardingPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);

  const [step, setStep] = useState(1);
  const currency = 'PKR';
  const [locale, setLocale] = useState(user?.locale ?? 'en-US');
  const [income, setIncome] = useState('5000');
  const [buckets, setBuckets] = useState(
    SUGGESTED_BUCKET_TEMPLATE.map((b) => ({ ...b })),
  );
  const [fundName, setFundName] = useState('Emergency buffer');
  const [fundTarget, setFundTarget] = useState('1200');
  const [fundDue, setFundDue] = useState('2027-06');

  const totalPct = buckets.reduce((sum, b) => sum + Number(b.percentage || 0), 0);

  async function handleFinish() {
    if (!user) return;
    if (Math.round(totalPct * 100) !== 10000) {
      toast.error(`Bucket percentages must total 100% (currently ${totalPct}%).`);
      return;
    }
    try {
      const updated = await apiClient.updateProfile(user.id, {
        currency,
        locale,
        onboardingCompleted: true,
      });
      const savedBuckets = await apiClient.updateBuckets(user.id, buckets);
      const incomeMinor = Math.round(Number(income) * 100);
      if (incomeMinor > 0) {
        await apiClient.startSalaryMonth(
          user.id,
          { incomeMinor, label: 'First Payday' },
          createIdempotencyKey(),
        );
      }
      if (fundName.trim() && Number(fundTarget) > 0) {
        const sinkingBucket = savedBuckets.find((b) => b.isDefaultSinking) ?? savedBuckets[0];
        if (sinkingBucket) {
          await apiClient.createSinkingFund(user.id, {
            name: fundName.trim(),
            targetMinor: Math.round(Number(fundTarget) * 100),
            savedMinor: 0,
            dueMonth: fundDue,
            bucketId: sinkingBucket.id,
          });
        }
      }
      setUser(updated);
      toast.success('Setup complete!');
      navigate('/');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to complete onboarding');
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-2xl rounded-xl border bg-card p-6 shadow-sm space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Welcome to Payday Buckets</h1>
            <p className="text-sm text-muted-foreground">Step {step} of 3</p>
          </div>
          <div className="flex gap-1.5">
            {[1, 2, 3].map((n) => (
              <span
                key={n}
                className={`h-2 w-8 rounded-full ${n <= step ? 'bg-primary' : 'bg-muted'}`}
              />
            ))}
          </div>
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="font-semibold">Locale & income</h2>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Locale</label>
              <input
                value={locale}
                onChange={(e) => setLocale(e.target.value)}
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
                placeholder="en-US"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Starting payday income ({currency})</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={income}
                onChange={(e) => setIncome(e.target.value)}
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Customize your buckets</h2>
              <span
                className={`text-sm font-medium ${
                  Math.round(totalPct * 100) === 10000 ? 'text-emerald-600' : 'text-destructive'
                }`}
              >
                Total: {totalPct}%
              </span>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {buckets.map((b, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    value={b.name}
                    onChange={(e) => {
                      const next = [...buckets];
                      next[idx] = { ...b, name: e.target.value };
                      setBuckets(next);
                    }}
                    className="col-span-5 rounded-lg border bg-background px-2.5 py-1.5 text-sm"
                  />
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={b.percentage}
                    onChange={(e) => {
                      const next = [...buckets];
                      next[idx] = { ...b, percentage: Number(e.target.value) };
                      setBuckets(next);
                    }}
                    className="col-span-3 rounded-lg border bg-background px-2.5 py-1.5 text-sm"
                  />
                  <select
                    value={b.type}
                    onChange={(e) => {
                      const next = [...buckets];
                      next[idx] = { ...b, type: e.target.value as BucketType };
                      setBuckets(next);
                    }}
                    className="col-span-4 rounded-lg border bg-background px-2 py-1.5 text-sm"
                  >
                    <option value={BucketType.SPEND}>SPEND</option>
                    <option value={BucketType.LOCKED}>LOCKED</option>
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="font-semibold">First sinking fund (optional)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Name</label>
                <input
                  value={fundName}
                  onChange={(e) => setFundName(e.target.value)}
                  className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Target ({currency})</label>
                <input
                  type="number"
                  min="0"
                  value={fundTarget}
                  onChange={(e) => setFundTarget(e.target.value)}
                  className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Due month</label>
                <input
                  type="month"
                  value={fundDue}
                  onChange={(e) => setFundDue(e.target.value)}
                  className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-between pt-2">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => s - 1)}
            className="rounded-lg border px-4 py-2 text-sm font-medium disabled:opacity-40"
          >
            Back
          </button>
          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="rounded-lg bg-primary text-primary-foreground px-4 py-2 text-sm font-medium"
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="rounded-lg bg-primary text-primary-foreground px-4 py-2 text-sm font-medium"
            >
              Finish setup
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
