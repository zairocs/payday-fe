import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Download, MonitorSmartphone, Pencil, RefreshCw, ShieldCheck, SunMoon } from 'lucide-react';
import { ThemeMode, type User } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { downloadFile } from '@/lib/download';
import { nameField } from '@/lib/validation';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/components/useTheme';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/ChoiceGroup';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextField } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { Panel } from '@/components/ui/Panel';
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
  const [resetOpen, setResetOpen] = useState(false);

  const { data: sessions = [] } = useQuery({
    queryKey: ['sessions', user.id],
    queryFn: () => apiClient.listSessions(user.id),
  });

  async function save(
    patch: Parameters<typeof apiClient.updateProfile>[1],
    message: string,
  ): Promise<boolean> {
    try {
      setUser(await apiClient.updateProfile(user.id, patch));
      toast.success(message);
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Your change wasn’t saved. Try again.');
      return false;
    }
  }

  async function exportData() {
    try {
      const data = await apiClient.exportUserData(user.id);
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

  function loadDemoData() {
    apiClient.resetDemoData();
    window.location.reload();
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
            variant="secondary"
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
            </ul>
          </Panel>

          <Panel title="Signed-in devices" className="flex-1">
            <ul className="divide-y border-t">
              {sessions.length === 0 && (
                <SettingRow icon={MonitorSmartphone} title="No other devices are signed in" />
              )}
              {sessions.map((session) => (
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

        <Panel title="Your data" description="Stored in this browser only.">
          <ul className="divide-y border-t">
            <SettingRow
              icon={Download}
              title="Export"
              description="Download everything as a JSON file."
            >
              <Button variant="secondary" size="sm" aria-label="Export data" onClick={exportData}>
                Export
              </Button>
            </SettingRow>
            <SettingRow
              icon={RefreshCw}
              title="Demo data"
              description="Replace everything with sample data."
            >
              <Button
                variant="secondary"
                size="sm"
                aria-label="Load demo data"
                onClick={() => setResetOpen(true)}
              >
                Load
              </Button>
            </SettingRow>
            <SettingRow
              icon={ShieldCheck}
              title="Privacy policy"
              description="What is stored, and who can see it."
            >
              <Button asChild variant="secondary" size="sm">
                <Link to="/privacy" aria-label="Read the privacy policy">
                  Read
                </Link>
              </Button>
            </SettingRow>
          </ul>
        </Panel>
      </div>

      <EditSettingDialog
        open={editingName}
        title="Edit name"
        field={nameField}
        initial={user.name}
        onSave={(name) => save({ name }, 'Name saved')}
        onClose={() => setEditingName(false)}
      >
        {(input) => <TextField label="Name" autoComplete="name" autoFocus {...input} />}
      </EditSettingDialog>
      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Load demo data?"
        description="This replaces everything you’ve added with sample data and signs you out. It can’t be undone."
        confirmLabel="Load demo data"
        destructive
        onConfirm={loadDemoData}
      />
    </div>
  );
}
