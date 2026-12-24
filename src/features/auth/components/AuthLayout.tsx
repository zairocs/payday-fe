import { Link } from 'react-router-dom';
import { CircleAlert } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { SplitExample } from '@/features/auth/components/SplitExample';

interface AuthLayoutProps {
  title: string;
  description?: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}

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
            Paydrop splits your salary the day it arrives. Savings are set aside first, and you see
            what’s left to spend.
          </p>
          <SplitExample />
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
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm"
    >
      <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
      <span className="min-w-0 break-words">{children}</span>
    </div>
  );
}
