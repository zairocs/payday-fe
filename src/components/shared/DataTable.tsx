import { cn } from '@/lib/utils';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Pagination } from '@/components/shared/Pagination';
import { usePagination } from '@/components/shared/usePagination';

export interface Column<T> {
  header: string;
  /** Hides the header visually, for a column of buttons. */
  hideHeader?: boolean;
  /** Amounts are right-aligned so digits line up. */
  numeric?: boolean;
  className?: string;
  cell: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  label: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** The same row as a card, used below 768px. */
  card: (row: T) => React.ReactNode;
}

const edge = 'first:pl-5 last:pr-5';

/**
 * Every list of records uses this: a table with real columns, or cards on small screens, in pages.
 * Give it a new `key` when filters change, so results start from the first page.
 */
export function DataTable<T>(props: DataTableProps<T>) {
  const { pageRows, pagination } = usePagination(props.rows);
  return (
    <div className="flex flex-1 flex-col">
      <PlainTable {...props} rows={pageRows} />
      <Pagination {...pagination} label={props.label} />
    </div>
  );
}

/** The table without pages, for short fixed lists or when the server does the paging. */
export function PlainTable<T>({ label, columns, rows, rowKey, card }: DataTableProps<T>) {
  return (
    <>
      <div className="hidden md:block">
        <Table>
          <TableCaption className="sr-only">{label}</TableCaption>
          <TableHeader>
            <TableRow className="border-t bg-surface-raised hover:bg-surface-raised">
              {columns.map((column) => (
                <TableHead
                  key={column.header}
                  scope="col"
                  className={cn(
                    'whitespace-nowrap px-3',
                    edge,
                    column.numeric && 'text-right',
                    column.className,
                  )}
                >
                  <span className={column.hideHeader ? 'sr-only' : undefined}>{column.header}</span>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={rowKey(row)} className="hover:bg-surface-raised">
                {columns.map((column) => (
                  <TableCell
                    key={column.header}
                    className={cn(
                      'h-14 px-3 py-2',
                      edge,
                      column.numeric && 'money whitespace-nowrap text-right',
                      column.className,
                    )}
                  >
                    {column.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul aria-label={label} className="divide-y border-t md:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)} className="px-4 py-4">
            {card(row)}
          </li>
        ))}
      </ul>
    </>
  );
}
