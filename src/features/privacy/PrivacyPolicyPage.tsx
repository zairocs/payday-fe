export function PrivacyPolicyPage() {
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground">Last updated: December 20, 2026</p>
      </div>

      <section className="rounded-xl border bg-card p-5 space-y-2">
        <h2 className="font-semibold">Data we store</h2>
        <p className="text-sm text-muted-foreground">
          Payday Buckets stores your profile, currency/locale settings, buckets, budget months,
          expenses, recurring bills, wait-queue items, sinking funds, and loans. In Phase 1, all
          data stays in your browser’s localStorage as a development mock.
        </p>
      </section>

      <section className="rounded-xl border bg-card p-5 space-y-2">
        <h2 className="font-semibold">Super admin support access</h2>
        <p className="text-sm text-muted-foreground">
          By default, administrators can only see account metadata and usage counts (never your
          financial amounts or transaction details). If you request troubleshooting help, a super
          admin may start a temporary, read-only <strong>Support Access</strong> session that
          requires re-authentication and a written reason, expires automatically after 30 minutes,
          and is permanently recorded in the audit log.
        </p>
      </section>

      <section className="rounded-xl border bg-card p-5 space-y-2">
        <h2 className="font-semibold">Soft delete & 30-day grace period</h2>
        <p className="text-sm text-muted-foreground">
          Deleted accounts are soft-deleted and retained for a 30-day grace period so they can be
          restored upon request before permanent removal in Phase 2.
        </p>
      </section>
    </div>
  );
}
