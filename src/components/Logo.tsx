/** Three bars of a payday split into buckets. */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill="hsl(var(--primary))" />
        <g fill="hsl(var(--primary-foreground))">
          <rect x="7" y="8" width="4.5" height="16" rx="1.5" />
          <rect x="13.75" y="13" width="4.5" height="11" rx="1.5" />
          <rect x="20.5" y="18" width="4.5" height="6" rx="1.5" />
        </g>
      </svg>
      <span className="text-lg font-bold tracking-tight">Paydrop</span>
    </span>
  );
}
