import { Modal } from '@/components/shared/Modal';
import { ExpenseForm } from '@/features/expenses/components/ExpenseForm';

interface QuickAddSheetProps {
  open: boolean;
  onClose: () => void;
}

export function QuickAddSheet({ open, onClose }: QuickAddSheetProps) {
  return (
    <Modal open={open} onClose={onClose} title="Add expense">
      <ExpenseForm onDone={onClose} />
    </Modal>
  );
}
