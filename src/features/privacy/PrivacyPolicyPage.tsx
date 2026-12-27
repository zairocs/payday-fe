import { PageHeader } from '@/components/shared/PageHeader';
import { Panel } from '@/components/shared/Panel';

const SECTIONS = [
  {
    title: 'Data we store',
    text: 'Paydrop stores your profile, region and currency, buckets, budget months, expenses, recurring bills, wait queue items, sinking funds and loans. In this version, all of it stays in this browser’s local storage.',
  },
  {
    title: 'What admins can see',
    text: 'Super admins can see your account details, your salary, and the budget, spending and balance of each bucket. They can see how many expenses, loans and sinking funds you have, but not the individual entries. They can also change your name or email, and block, delete or restore your account. Those changes are recorded in the audit log.',
  },
  {
    title: 'Deleting your account',
    text: 'Deleted accounts are kept for 30 days so they can be restored if you ask. Permanent removal after that will come with the online version.',
  },
];

export function PrivacyPolicyPage() {
  return (
    <div className="max-w-3xl space-y-4 md:space-y-5">
      <PageHeader title="Privacy policy" description="Last updated December 25, 2026" />
      <Panel>
        <div className="divide-y">
          {SECTIONS.map((section) => (
            <section key={section.title} className="px-4 py-5 md:px-5">
              <h2 className="font-semibold">{section.title}</h2>
              <p className="mt-1.5 max-w-prose text-muted-foreground">{section.text}</p>
            </section>
          ))}
        </div>
      </Panel>
    </div>
  );
}
