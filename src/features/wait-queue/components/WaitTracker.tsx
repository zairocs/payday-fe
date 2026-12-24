import { WAIT_QUEUE_DAYS, getWaitDaysRemaining } from '@/domain';
import { cn } from '@/lib/utils';

/** Seven blocks, one per day of the wait. Blocks fill as days pass. */
export function WaitTracker({ waitUntil }: { waitUntil: string }) {
  const daysLeft = Math.min(WAIT_QUEUE_DAYS, getWaitDaysRemaining(waitUntil));
  const passed = WAIT_QUEUE_DAYS - daysLeft;
  return (
    <div>
      <div className="flex gap-1" aria-hidden="true">
        {Array.from({ length: WAIT_QUEUE_DAYS }, (_, day) => (
          <span
            key={day}
            className={cn('h-2 flex-1 rounded-sm', day < passed ? 'bg-primary' : 'bg-primary/15')}
          />
        ))}
      </div>
      <p className="mt-1.5 text-sm">
        {daysLeft === 0 ? 'Wait is over' : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`}
      </p>
    </div>
  );
}
