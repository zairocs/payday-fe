import { useId, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Pagination as PaginationNav,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
} from '@/components/ui/pagination';
import { IconButton } from '@/components/shared/IconButton';
import { Select } from '@/components/shared/Select';
import {
  PAGE_SIZES,
  pageCount,
  pageNumbers,
  type PageState,
} from '@/components/shared/usePagination';

interface PaginationProps extends PageState {
  /** What is being paged, such as "Expenses". */
  label: string;
  total: number;
  /** Leaves out page numbers, for narrow panels. */
  compact?: boolean;
}

/** Footer for every list: rows per page, the range showing, and page buttons. Short lists have none. */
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

  // Nothing to page through, whichever size is chosen.
  if (total <= PAGE_SIZES[0]) return null;

  const pages = pageCount(total, pageSize);
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);

  return (
    <div
      ref={footer}
      className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-3 border-t px-4 py-3 text-sm md:px-5"
    >
      <div className="flex items-center gap-2">
        <Label htmlFor={selectId} className="font-normal text-muted-foreground">
          Rows<span className={cn('sr-only', !compact && 'sm:not-sr-only')}> per page</span>
        </Label>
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
        <PaginationNav aria-label={`${label} pages`} className="mx-0 w-auto">
          <PaginationContent>
            <PaginationItem>
              <IconButton
                className="-ml-1"
                label="Previous page"
                disabled={page <= 1}
                onClick={() => goTo(page - 1)}
                icon={ChevronLeft}
              />
            </PaginationItem>
            {!compact &&
              pageNumbers(page, pages).map((number, i) =>
                number === null ? (
                  <PaginationItem key={`gap-${i}`} className="hidden md:block">
                    <PaginationEllipsis className="w-6 text-muted-foreground" />
                  </PaginationItem>
                ) : (
                  <PaginationItem key={number} className="hidden md:block">
                    <Button
                      variant={number === page ? 'outline' : 'ghost'}
                      size="icon-sm"
                      className="money"
                      aria-label={`Page ${number}`}
                      aria-current={number === page ? 'page' : undefined}
                      onClick={() => goTo(number)}
                    >
                      {number}
                    </Button>
                  </PaginationItem>
                ),
              )}
            <PaginationItem>
              {' '}
              <IconButton
                className="-mr-2"
                label="Next page"
                disabled={page >= pages}
                onClick={() => goTo(page + 1)}
                icon={ChevronRight}
              />
            </PaginationItem>
          </PaginationContent>
        </PaginationNav>
      </div>
    </div>
  );
}
