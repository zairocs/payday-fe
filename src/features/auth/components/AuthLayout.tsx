import { Alert, AlertDescription } from '@/components/ui/alert';
import { Link } from 'react-router-dom';
import { ChartNoAxesColumn, CircleAlert, PiggyBank, Wallet } from 'lucide-react';
import { Logo } from '@/components/Logo';

interface AuthLayoutProps {
  title: string;
  description?: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}

const POINTS = [
  {
    icon: PiggyBank,
    title: 'Savings come first',
    text: 'Your salary is split into buckets, and savings are locked away on payday.',
  },
  {
    icon: Wallet,
    title: 'One amount to check',
    text: 'See what’s safe to spend across your everyday buckets.',
  },
  {
    icon: ChartNoAxesColumn,
    title: 'Everything in one place',
    text: 'Track expenses, bills, loans and the things you’re saving for.',
  },
];

/** Shared frame for signed-out pages: the product on the left (desktop only), the form on the right. */
export function AuthLayout({ title, description, children, footer }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <header className="flex h-16 shrink-0 items-center px-5 md:px-8 lg:hidden">
        <Logo />
      </header>

      <aside className="hidden flex-1 flex-col border-r px-12 py-10 lg:flex xl:px-20">
        <Logo />
        <div className="my-auto w-full max-w-xl py-12">
          <p className="max-w-md text-4xl font-semibold leading-tight tracking-tight">
            Know what’s safe to spend until next payday.
          </p>
          <p className="mt-4 max-w-md text-base text-muted-foreground">
            A budget that starts when your salary arrives, not on the 1st.
          </p>
          <ul className="mt-10 max-w-md divide-y border-y">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4 py-4">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <main className="flex flex-1 justify-center px-5 pb-12 pt-6 sm:items-center sm:pt-12 lg:bg-surface lg:px-12">
        <div className="w-full max-w-sm">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {description && <p className="mt-1.5 text-muted-foreground">{description}</p>}
          <div className="mt-8">{children}</div>
          <div className="mt-6 text-sm text-muted-foreground">{footer}</div>
        </div>
      </main>
    </div>
  );
}

export function AuthLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      className="rounded font-semibold text-accent-foreground underline-offset-4 hover:underline"
    >
      {children}
    </Link>
  );
}

/** A problem with the whole form, such as an unknown account. */
export function FormError({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <Alert variant="destructive" className="bg-destructive/10">
      <CircleAlert className="h-4 w-4" aria-hidden="true" />
      <AlertDescription className="break-words text-foreground">{children}</AlertDescription>
    </Alert>
  );
}
