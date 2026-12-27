import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DataTable } from '@/components/shared/DataTable';
import { pageNumbers } from '@/components/shared/usePagination';

const makeRows = (count: number) => Array.from({ length: count }, (_, i) => `Row ${i + 1}`);
const table = (count: number) => (
  <DataTable
    label="Things"
    columns={[{ header: 'Name', cell: (row: string) => row }]}
    rows={makeRows(count)}
    rowKey={(row) => row}
    card={(row) => row}
  />
);
const cells = () =>
  within(screen.getByRole('table'))
    .getAllByRole('cell')
    .map((cell) => cell.textContent);
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));

beforeEach(() => localStorage.clear());

describe('DataTable pages', () => {
  it('shows 10 rows at first and moves between pages', async () => {
    render(table(23));
    expect(cells()).toHaveLength(10);
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();
    await press('Next page');
    expect(screen.getByText('11–20 of 23')).toBeInTheDocument();
    await press('Page 3');
    expect(cells()).toEqual(['Row 21', 'Row 22', 'Row 23']);
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
  });

  it('keeps the top row in view when rows per page changes, and remembers the choice', async () => {
    const { unmount } = render(table(40));
    await press('Page 3');
    await userEvent.click(screen.getByLabelText('Rows per page'));
    await userEvent.click(screen.getByRole('option', { name: '5' }));
    expect(cells()[0]).toBe('Row 21');
    unmount();
    render(table(40));
    expect(cells()).toHaveLength(5);
  });

  it('steps back when the last page empties', async () => {
    const { rerender } = render(table(11));
    await press('Next page');
    expect(cells()).toEqual(['Row 11']);
    rerender(table(10));
    expect(screen.getByText('1–10 of 10')).toBeInTheDocument();
  });
});

it.each([
  [1, 5, [1, 2, 3, 4, 5]],
  [1, 12, [1, 2, 3, 4, 5, null, 12]],
  [6, 12, [1, null, 5, 6, 7, null, 12]],
  [12, 12, [1, null, 8, 9, 10, 11, 12]],
])('page %i of %i shows the right numbers', (page, pages, expected) => {
  expect(pageNumbers(page, pages)).toEqual(expected);
});
