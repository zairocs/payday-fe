import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from '@/components/ui/button';
import { DayOfMonthField, MonthField } from '@/components/shared/PickerField';

it('blocks presses and says what is happening while loading', async () => {
  const onClick = vi.fn();
  render(
    <Button loading loadingText="Saving…" onClick={onClick}>
      Save bill
    </Button>,
  );
  const button = screen.getByRole('button', { name: 'Saving…' });
  expect(button).toBeDisabled();
  await userEvent.click(button);
  expect(onClick).not.toHaveBeenCalled();
});

it('picks a month, and doesn’t offer past ones', async () => {
  const onChange = vi.fn();
  render(<MonthField label="Due month" value="2027-06" min="2027-03" onChange={onChange} />);
  await userEvent.click(screen.getByLabelText('Due month'));
  expect(screen.getByRole('button', { name: 'Feb 2027' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Previous year' })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'Next year' }));
  await userEvent.click(screen.getByRole('button', { name: 'Feb 2028' }));
  expect(onChange).toHaveBeenCalledWith('2028-02');
  expect(screen.queryByRole('button', { name: 'Next year' })).not.toBeInTheDocument();
});

it('moves between days with the arrow keys', async () => {
  const onChange = vi.fn();
  render(<DayOfMonthField label="Due day" value="10" onChange={onChange} />);
  await userEvent.click(screen.getByLabelText('Due day'));
  expect(screen.getByRole('button', { name: 'Day 10' })).toHaveFocus();
  await userEvent.keyboard('{ArrowDown}{ArrowRight}{Enter}');
  expect(onChange).toHaveBeenCalledWith('18');
});
