import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { ModalShell } from './ui/WorkspacePrimitives';

interface GoogleConfirmModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  children?: ReactNode;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}

export function GoogleConfirmModal({
  open,
  title,
  subtitle,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  busy = false,
  children,
  onCancel,
  onConfirm,
}: GoogleConfirmModalProps) {
  if (!open) return null;

  return (
    <ModalShell
      title={title}
      subtitle={subtitle}
      onClose={onCancel}
      busy={busy}
      maxWidthClass="max-w-md"
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-10 rounded-lg px-4 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onConfirm()}
            className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50 ${
              destructive
                ? 'bg-destructive text-destructive-foreground'
                : 'bg-primary text-primary-foreground'
            }`}
          >
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            <span>{busy ? 'Working…' : confirmLabel}</span>
          </button>
        </div>
      }
    >
      <div className="space-y-3 text-sm text-foreground">{children}</div>
    </ModalShell>
  );
}
