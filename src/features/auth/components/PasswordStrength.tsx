import { Meter } from '@/components/shared/Meter';

const LABELS = ['Weak', 'Weak', 'Fair', 'Good', 'Strong'];

export function PasswordStrength({ password }: { password: string }) {
  if (!password) return null;
  const score = [
    password.length >= 8,
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;
  return (
    <div className="mt-3 flex items-center gap-3">
      <Meter percent={Math.max(1, score) * 25} label="Password strength" />
      <span className="w-12 shrink-0 text-right text-sm font-medium">{LABELS[score]}</span>
    </div>
  );
}
