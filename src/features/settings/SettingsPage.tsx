import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Clock,
  Download,
  KeyRound,
  Lock,
  MonitorSmartphone,
  Pencil,
  ShieldCheck,
  SunMoon,
} from 'lucide-react';
import {
  BucketType,
  ThemeMode,
  formatMoney,
  minorToMajor,
  parseMajorToMinor,
  type User,
} from '@/domain';
import { apiClient } from '@/lib/api/client';
import { reload } from '@/lib/api/reload';
import { downloadFile } from '@/lib/download';
import { roundPercent } from '@/lib/split';
import { nameField, optionalAmountField } from '@/lib/validation';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/components/useTheme';
import { Avatar } from '@/components/shared/Avatar';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/shared/ChoiceGroup';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { MoneyField, TextField } from '@/components/shared/Field';
import { PageHeader } from '@/components/shared/PageHeader';
import { RowsSkeleton } from '@/components/shared/PageSkeleton';
import { Panel } from '@/components/shared/Panel';
import { ChangePasswordDialog } from '@/features/settings/components/ChangePasswordDialog';
import { EditBucketsDialog } from '@/features/settings/components/EditBucketsDialog';
import { EditSettingDialog } from '@/features/settings/components/EditSettingDialog';
import { SettingRow } from '@/features/settings/components/SettingRow';

const THEMES = [
  { value: ThemeMode.LIGHT, label: 'Light' },
  { value: ThemeMode.DARK, label: 'Dark' },
  { value: ThemeMode.SYSTEM, label: 'Auto' },
] as const;

export function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  return user && <Settings user={user} />;
}

function Settings({ user }: { user: User }) {
  const setUser = useAuthStore((s) => s.setUser);
  const { theme, setTheme } = useTheme();
  const [editingName, setEditingName] = useState(false);
  const [editingThreshold, setEditingThreshold] = useState(false);
  const [editingBuckets, setEditingBuckets] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [signingOutOthers, setSigningOutOthers] = useState(false);
  const queryClient = useQueryClient();

  const { data: sessions } = useQuery({
    queryKey: ['sessions', user.id],
    queryFn: () => apiClient.listSessions(),
  });

  const signOutOthers = useMutation({
    mutationFn: () => apiClient.revokeOtherSessions(),
    onSuccess: () => {
      reload(queryClient, ['sessions', user.id]);
      toast.success('Other devices signed out');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const { data: buckets } = useQuery({
    queryKey: ['buckets', user.id],
    queryFn: () => apiClient.getBuckets(),
  });
  const threshold = user.waitThresholdMinor;

  async function save(
    patch: Parameters<typeof apiClient.updateProfile>[0],
    message: string,
  ): Promise<boolean> {
    try {
      setUser(await apiClient.updateProfile(patch));
      toast.success(message);
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Your change wasn’t saved. Try again.');
      return false;
    }
  }

  async function exportData() {
    try {
      const data = await apiClient.exportUserData();
      downloadFile(
        `paydrop-export-${new Date().toISOString().slice(0, 10)}.json`,
        JSON.stringify(data, null, 2),
        'application/json',
      );
      toast.success('Data exported');
    } catch {
      toast.error('Your data wasn’t exported. Try again.');
    }
  }

  return (
    <div className="space-y-4 md:space-y-5">
      <PageHeader title="Settings" description="Your profile, preferences and data." />

      <Panel>
        <div className="flex flex-wrap items-center gap-4 p-4 md:p-5">
          <Avatar name={user.name} size="lg" />
          <div className="min-w-0 flex-1">
            <h2 className="break-words text-lg font-semibold leading-snug">{user.name}</h2>
            <p className="break-all text-sm text-muted-foreground">{user.email}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            icon={Pencil}
            fullWidth="mobile"
            onClick={() => setEditingName(true)}
          >
            Edit name
          </Button>
        </div>
      </Panel>

      <div className="grid gap-4 md:gap-5 xl:grid-cols-2">
        <div className="flex flex-col gap-4 md:gap-5">
          <Panel title="Preferences">
            <ul className="divide-y border-t">
              <SettingRow icon={SunMoon} title="Theme" description="Light, dark or automatic." wide>
                <Segmented
                  label="Theme"
                  hideLabel
                  options={THEMES}
                  value={theme}
                  onChange={setTheme}
                />
              </SettingRow>
              <SettingRow
                icon={KeyRound}
                title="Password"
                description="Changing it signs out your other devices."
              >
                <Button
                  variant="outline"
                  size="sm"
                  aria-label="Change password"
                  onClick={() => setChangingPassword(true)}
                >
                  Change
                </Button>
              </SettingRow>
              <SettingRow
                icon={Clock}
                title="Suggest the wait queue"
                description={
                  threshold > 0
                    ? `For expenses of ${formatMoney(threshold, user.currency, user.locale)} or more.`
                    : 'Off.'
                }
              >
                <Button
                  variant="outline"
                  size="sm"
                  aria-label="Change when to suggest the wait queue"
                  onClick={() => setEditingThreshold(true)}
                >
                  Change
                </Button>
              </SettingRow>
            </ul>
          </Panel>
          <Panel className="flex-1" title="Your data" description="Saved in your Paydrop account.">
            <ul className="divide-y border-t">
              <SettingRow
                icon={Download}
                title="Export"
                description="Download everything as a JSON file."
              >
                <Button variant="outline" size="sm" aria-label="Export data" onClick={exportData}>
                  Export
                </Button>
              </SettingRow>
              <SettingRow
                icon={ShieldCheck}
                title="Privacy policy"
                description="What is stored, and who can see it."
              >
                <Button asChild variant="outline" size="sm">
                  <Link to="/privacy" aria-label="Read the privacy policy">
                    Read
                  </Link>
                </Button>
              </SettingRow>
            </ul>
          </Panel>
        </div>

        <div className="flex flex-col gap-4 md:gap-5">
          <Panel
            title="Buckets"
            description="How each salary is split."
            action={
              <Button
                variant="outline"
                size="sm"
                icon={Pencil}
                disabled={!buckets?.length}
                onClick={() => setEditingBuckets(true)}
              >
                Edit buckets
              </Button>
            }
          >
            {!buckets && (
              <div role="status" aria-label="Loading buckets">
                <RowsSkeleton rows={5} />
              </div>
            )}
            <ul className={cn('divide-y text-sm', buckets && 'border-t')}>
              {buckets?.map((bucket) => (
                <li
                  key={bucket.id}
                  className="flex min-h-11 items-center justify-between gap-4 px-4 py-2 md:px-5"
                >
                  <span className="min-w-0 break-words font-medium">{bucket.name}</span>
                  <span className="flex shrink-0 items-center gap-4">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      {bucket.type === BucketType.LOCKED && (
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {bucket.type === BucketType.LOCKED ? 'Locked' : 'Spend'}
                    </span>
                    <span className="money w-14 text-right font-semibold">
                      {roundPercent(bucket.percentage)}%
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel
            title="Signed-in devices"
            className="flex-1"
            action={
              sessions?.some((s) => !s.isCurrent) && (
                <Button variant="outline" size="sm" onClick={() => setSigningOutOthers(true)}>
                  Sign out others
                </Button>
              )
            }
          >
            {!sessions && (
              <div role="status" aria-label="Loading devices">
                <RowsSkeleton rows={1} />
              </div>
            )}
            <ul className={cn('divide-y', sessions && 'border-t')}>
              {sessions?.length === 0 && (
                <SettingRow icon={MonitorSmartphone} title="No other devices are signed in" />
              )}
              {sessions?.map((session) => (
                <SettingRow
                  key={session.id}
                  icon={MonitorSmartphone}
                  title={session.device}
                  description={`IP address ${session.ipAddress}`}
                >
                  <span className="text-sm text-muted-foreground">
                    {session.isCurrent ? 'This device' : 'Signed in'}
                  </span>
                </SettingRow>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      <EditSettingDialog
        open={editingName}
        title="Edit name"
        field={nameField}
        initial={user.name}
        onSave={(name) => save({ name }, 'Name saved')}
        onClose={() => setEditingName(false)}
      >
        {(input) => (
          <TextField
            label="Name"
            placeholder="Enter your name"
            autoComplete="name"
            autoFocus
            {...input}
          />
        )}
      </EditSettingDialog>
      <EditSettingDialog
        open={editingThreshold}
        title="Suggest the wait queue"
        field={optionalAmountField}
        initial={threshold > 0 ? minorToMajor(threshold, user.currency).toFixed(2) : ''}
        onSave={(amount) =>
          save(
            { waitThresholdMinor: parseMajorToMinor(amount || '0', user.currency) },
            'Wait queue setting saved',
          )
        }
        onClose={() => setEditingThreshold(false)}
      >
        {(input) => (
          <MoneyField
            label="For expenses of at least"
            currency={user.currency}
            hint="When you add one this big, you’re offered 7 days to think it over. Leave it blank to turn this off."
            autoFocus
            {...input}
          />
        )}
      </EditSettingDialog>
      <ChangePasswordDialog open={changingPassword} onClose={() => setChangingPassword(false)} />
      <ConfirmDialog
        open={signingOutOthers}
        onClose={() => setSigningOutOthers(false)}
        title="Sign out other devices?"
        description="They’ll need your password to sign in again. This device stays signed in."
        confirmLabel="Sign out other devices"
        loadingText="Signing out…"
        onConfirm={() => signOutOthers.mutateAsync()}
      />
      {buckets && (
        <EditBucketsDialog
          open={editingBuckets}
          onClose={() => setEditingBuckets(false)}
          buckets={buckets}
        />
      )}
    </div>
  );
}
