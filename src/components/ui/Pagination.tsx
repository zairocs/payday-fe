import { useId, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button, IconButton } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { PAGE_SIZES, pageCount, pageNumbers, type PageState } from '@/components/ui/usePagination';

interface PaginationProps extends PageState {
  /** What is being paged, such as "Expenses". */
  label: string;
  total: number;
  /** Leaves out page numbers, for narrow panels. */
  compact?: boolean;
}

/** Footer for every list: rows per page, the range showing, and page buttons. */
export function Pagination({
  label,
  total,
  page,
  pageSize,
  setPage,
  setPageSize,
  compact,
}: PaginationProps) {
  const selectId = useId();
  const footer = useRef<HTMLDivElement>(null);

  function goTo(next: number) {
    setPage(next);
    // The pager sits below the list, so on a long one bring the first row back into view.
    const list = footer.current?.parentElement;
    if (list && list.getBoundingClientRect().top < 0) list.scrollIntoView();
  }

  const pages = pageCount(total, pageSize);
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);

  return (
    <div
      ref={footer}
      className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-3 border-t px-4 py-3 text-sm md:px-5"
    >
      <div className="flex items-center gap-2">
        <label htmlFor={selectId} className="text-muted-foreground">
          Rows<span className={cn('sr-only', !compact && 'sm:not-sr-only')}> per page</span>
        </label>
        <Select
          id={selectId}
          size="sm"
          className="money w-[4.5rem]"
          value={String(pageSize)}
          onChange={(size) => setPageSize(Number(size))}
          options={PAGE_SIZES.map((size) => ({ value: String(size), label: String(size) }))}
        />
      </div>

      <div className="flex items-center gap-3">
        <p className="money whitespace-nowrap text-muted-foreground" aria-live="polite">
          {start}–{end} of {total}
        </p>
        <nav aria-label={`${label} pages`} className="flex items-center gap-1">
          <IconButton
            className="-ml-1"
            label="Previous page"
            disabled={page <= 1}
            onClick={() => goTo(page - 1)}
            icon={ChevronLeft}
          />
          {!compact &&
            pageNumbers(page, pages).map((number, i) =>
              number === null ? (
                <span
                  key={`gap-${i}`}
                  className="hidden w-6 text-center text-muted-foreground md:block"
                >
                  …
                </span>
              ) : (
                <Button
                  key={number}
                  variant={number === page ? 'soft' : 'ghost'}
                  size="icon-sm"
                  className="money hidden md:inline-flex"
                  aria-label={`Page ${number}`}
                  aria-current={number === page ? 'page' : undefined}
                  onClick={() => goTo(number)}
                >
                  {number}
                </Button>
              ),
            )}
          <IconButton
            className="-mr-2"
            label="Next page"
            disabled={page >= pages}
            onClick={() => goTo(page + 1)}
            icon={ChevronRight}
          />
        </nav>
      </div>
    </div>
  );
}
