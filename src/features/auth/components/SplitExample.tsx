import { Lock } from 'lucide-react';

const SPEND = [
  { name: 'Living', share: 30, left: 37 },
  { name: 'Charity', share: 3, left: 67 },
  { name: 'Learning', share: 4, left: 100 },
  { name: 'Fun', share: 8, left: 15 },
];
const LOCKED = [
  { name: 'Investing', share: 30 },
  { name: 'Business fund', share: 15 },
  { name: 'Sinking funds', share: 10 },
];

/** A fixed example of the dashboard's payday split, for people who haven't signed in yet. */
export function SplitExample() {
  return (
    <figure className="mt-12">
      <div className="flex gap-3" aria-hidden="true">
        <div className="flex gap-[2px]" style={{ flex: '45 1 0' }}>
          {SPEND.map((bucket) => (
            <span
              key={bucket.name}
              className="h-16 overflow-hidden rounded-[4px] bg-primary/20"
              style={{ flex: `${bucket.share} 1 0` }}
            >
              <span className="block h-full bg-primary" style={{ width: `${bucket.left}%` }} />
            </span>
          ))}
        </div>
        <div className="flex gap-[2px]" style={{ flex: '55 1 0' }}>
          {LOCKED.map((bucket) => (
            <span
              key={bucket.name}
              className="h-16 rounded-[4px] bg-muted-foreground/45"
              style={{ flex: `${bucket.share} 1 0` }}
            />
          ))}
        </div>
      </div>
      <dl className="mt-3 flex gap-3">
        <div className="min-w-0" style={{ flex: '45 1 0' }}>
          <dt className="text-sm text-muted-foreground">Safe to spend</dt>
          <dd className="figure text-xl">PKR 27,400</dd>
        </div>
        <div className="min-w-0" style={{ flex: '55 1 0' }}>
          <dt className="flex items-center gap-1 text-sm text-muted-foreground">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            Set aside
          </dt>
          <dd className="figure text-xl">PKR 82,500</dd>
        </div>
      </dl>
      <figcaption className="mt-6 text-sm text-muted-foreground">
        Example: a PKR 150,000 salary, 24 days after payday.
      </figcaption>
    </figure>
  );
}
