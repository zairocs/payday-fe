import type { RecurringExpense } from '@/domain';
import { cn } from '@/lib/utils';
import { Panel } from '@/components/shared/Panel';

interface BillCalendarProps {
  bills: RecurringExpense[];
  locale: string;
  now?: Date;
}

/** This month at a glance, with the days bills are due filled in. */
export function BillCalendar({ bills, locale, now = new Date() }: BillCalendarProps) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const today = now.getDate();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  // Weeks start on Monday.
  const offset = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  const format = (day: number, options: Intl.DateTimeFormatOptions) =>
    new Date(Date.UTC(year, month, day)).toLocaleDateString(locale, {
      ...options,
      timeZone: 'UTC',
    });
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    format(8 - offset + i, { weekday: 'short' }),
  );

  return (
    <Panel
      title={format(1, { month: 'long', year: 'numeric' })}
      description="Days your bills are due"
    >
      <div className="px-4 pb-5 md:px-5">
        <div
          aria-hidden="true"
          className="mx-auto grid max-w-sm grid-cols-7 gap-1 text-center text-sm"
        >
          {weekdays.map((day) => (
            <span key={day} className="pb-1 text-xs text-muted-foreground">
              {day}
            </span>
          ))}
          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
            const due = bills.some((b) => b.dayOfMonth === day);
            return (
              <span
                key={day}
                style={day === 1 ? { gridColumnStart: offset + 1 } : undefined}
                className={cn(
                  'money flex h-9 items-center justify-center rounded-md',
                  due
                    ? 'bg-primary font-semibold text-primary-foreground'
                    : 'text-muted-foreground',
                  day === today && 'font-semibold ring-1 ring-inset ring-foreground',
                  day === today && !due && 'text-foreground',
                  day === today && due && 'ring-2 ring-offset-2 ring-offset-card',
                )}
              >
                {day}
              </span>
            );
          })}
        </div>
        <ul className="mx-auto mt-4 max-w-sm space-y-1.5 border-t pt-4 text-sm">
          {[...bills]
            .sort((a, b) => a.dayOfMonth - b.dayOfMonth)
            .map((bill) => (
              <li key={bill.id} className="flex gap-3">
                <span className="money w-14 shrink-0 text-muted-foreground">
                  {format(bill.dayOfMonth, { day: 'numeric', month: 'short' })}
                </span>
                <span className="min-w-0 break-words">{bill.name}</span>
              </li>
            ))}
        </ul>
      </div>
    </Panel>
  );
}
