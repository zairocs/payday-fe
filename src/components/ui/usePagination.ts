import { useState } from 'react';

export const PAGE_SIZES = [5, 10, 25, 50] as const;
const DEFAULT_SIZE = 10;
const STORAGE_KEY = 'paydrop_rows_per_page';

function savedSize(): number {
  const saved = Number(localStorage.getItem(STORAGE_KEY));
  return PAGE_SIZES.some((size) => size === saved) ? saved : DEFAULT_SIZE;
}

export interface PageState {
  page: number;
  pageSize: number;
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
}

/** Current page and rows per page. The chosen size is remembered and shared by every list. */
export function usePageState(): PageState {
  const [page, setPage] = useState(1);
  const [pageSize, setSize] = useState(savedSize);
  return {
    page,
    pageSize,
    setPage,
    setPageSize(size) {
      localStorage.setItem(STORAGE_KEY, String(size));
      // Stay on the page holding the row that was at the top.
      setPage(Math.floor(((page - 1) * pageSize) / size) + 1);
      setSize(size);
    },
  };
}

/** Pages through rows already in memory. Falls back to the last page when rows are removed. */
export function usePagination<T>(rows: T[]) {
  const state = usePageState();
  const page = Math.min(state.page, pageCount(rows.length, state.pageSize));
  const start = (page - 1) * state.pageSize;
  return {
    pageRows: rows.slice(start, start + state.pageSize),
    pagination: { ...state, page, total: rows.length },
  };
}

export function pageCount(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

/** Page numbers to show, with null for a gap: 1 … 4 5 6 … 12. */
export function pageNumbers(page: number, pages: number): Array<number | null> {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const first = Math.min(Math.max(2, page - 1), pages - 4);
  const last = Math.max(Math.min(pages - 1, page + 1), 5);
  const middle = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  return [1, ...(first > 2 ? [null] : []), ...middle, ...(last < pages - 1 ? [null] : []), pages];
}
