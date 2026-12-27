import { expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';

it('stays open and busy until the request finishes, and open if it fails', async () => {
  const onClose = vi.fn();
  let fail = () => {};
  let finish = () => {};
  const onConfirm = vi
    .fn()
    .mockImplementationOnce(() => new Promise((_, reject) => (fail = () => reject(new Error()))))
    .mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
  render(
    <ConfirmDialog
      open
      onClose={onClose}
      title="Sign out?"
      description="Your data stays saved."
      confirmLabel="Sign out"
      loadingText="Signing out…"
      onConfirm={onConfirm}
    />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  expect(screen.getByRole('button', { name: 'Signing out…' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  await userEvent.keyboard('{Escape}');
  expect(onClose).not.toHaveBeenCalled();

  fail();
  await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
  expect(onClose).not.toHaveBeenCalled();
  finish();
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
});
