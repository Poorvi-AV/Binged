import { Button } from './Button';
import { ResponsiveModal } from './ResponsiveModal';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  isLoading?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Remove',
  isLoading = false,
}: ConfirmDialogProps) {
  return (
    <ResponsiveModal open={open} onClose={onClose} title={title}>
      <div className="space-y-6">
        <p className="text-sm text-muted">{description}</p>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button onClick={onConfirm} isLoading={isLoading}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </ResponsiveModal>
  );
}
