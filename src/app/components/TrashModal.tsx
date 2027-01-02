import React, { useState } from 'react';
import { FileText, History, Link2, RotateCcw, Trash2 } from 'lucide-react';
import type { TrashItem } from '../utils/workspaceTrash';
import { InlineMetaRow, ModalShell, WorkspaceEmptyState } from './ui/WorkspacePrimitives';

interface TrashModalProps {
  open: boolean;
  onClose: () => void;
  items: TrashItem[];
  onRestore: (item: TrashItem) => Promise<void>;
  onDeletePermanent: (item: TrashItem) => Promise<void>;
  onEmptyTrash?: () => Promise<void>;
}

function formatDeletedAt(iso: string): string {
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return iso;
  return new Date(parsed).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function kindLabel(item: TrashItem): string {
  if (item.kind === 'section') {
    const count = item.section.versions.length;
    return count === 0
      ? 'Empty chapter'
      : `Chapter · ${count} ${count === 1 ? 'version' : 'versions'} preserved`;
  }
  if (item.kind === 'version') {
    return `Version v${item.version.versionNumber} of ${item.sectionTitle}`;
  }
  return item.resource.type === 'link'
    ? `Resource link · ${item.resource.category}`
    : `Resource file · ${item.resource.category}`;
}

export function TrashModal({
  open,
  onClose,
  items,
  onRestore,
  onDeletePermanent,
  onEmptyTrash,
}: TrashModalProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmEmpty, setConfirmEmpty] = useState(false);

  const handleRestore = async (item: TrashItem) => {
    if (busyId) return;
    setBusyId(item.id);
    try {
      await onRestore(item);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeletePermanent = async (item: TrashItem) => {
    if (busyId) return;
    setBusyId(item.id);
    try {
      await onDeletePermanent(item);
    } finally {
      setBusyId(null);
    }
  };

  const handleEmpty = async () => {
    if (!onEmptyTrash || busyId) return;
    setBusyId('__empty__');
    try {
      await onEmptyTrash();
      setConfirmEmpty(false);
    } finally {
      setBusyId(null);
    }
  };

  if (!open) return null;

  return (
    <ModalShell
      onClose={onClose}
      busy={!!busyId}
      title="Project Trash"
      subtitle="Deleted chapters, versions, and resources keep their history here until restored or permanently removed."
      maxWidthClass="max-w-xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <span className="text-xs tabular-nums text-muted-foreground">
            {items.length} {items.length === 1 ? 'item' : 'items'} in Trash
          </span>
          <div className="flex items-center gap-2">
            {items.length > 0 && onEmptyTrash && !confirmEmpty && (
              <button
                type="button"
                onClick={() => setConfirmEmpty(true)}
                className="min-h-10 rounded-lg px-3 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10"
              >
                Empty Trash
              </button>
            )}
            {confirmEmpty && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmEmpty(false)}
                  className="min-h-10 rounded-lg px-3 text-xs font-medium text-muted-foreground hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busyId === '__empty__'}
                  onClick={() => void handleEmpty()}
                  className="min-h-10 rounded-lg bg-destructive px-3 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                >
                  {busyId === '__empty__' ? 'Emptying…' : 'Confirm permanent delete'}
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 rounded-lg border border-input bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
            >
              Done
            </button>
          </div>
        </div>
      }
    >
      {items.length === 0 ? (
        <WorkspaceEmptyState
          icon={<Trash2 className="size-5" aria-hidden="true" />}
          title="Trash is empty"
          description="Removed chapters, obsolete paper versions, and deleted resources will appear here so you can restore them anytime."
        />
      ) : (
        <div className="divide-y divide-border rounded-xl border border-border bg-background/50">
          {items.map(item => {
            const busy = busyId === item.id;
            const icon =
              item.kind === 'section' ? (
                <FileText className="size-4 text-muted-foreground" aria-hidden="true" />
              ) : item.kind === 'version' ? (
                <History className="size-4 text-primary" aria-hidden="true" />
              ) : (
                <Link2 className="size-4 text-muted-foreground" aria-hidden="true" />
              );

            return (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-card">
                    {icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">{item.title}</p>
                    <InlineMetaRow
                      className="mt-0.5"
                      items={[
                        kindLabel(item),
                        `Removed by ${item.deletedBy.split(' ')[0] || 'member'}`,
                        formatDeletedAt(item.deletedAt),
                      ]}
                    />
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!!busyId}
                    onClick={() => void handleRestore(item)}
                    className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-input bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-50"
                  >
                    <RotateCcw className="size-3.5" aria-hidden="true" />
                    {busy ? 'Restoring…' : 'Restore'}
                  </button>
                  <button
                    type="button"
                    disabled={!!busyId}
                    onClick={() => void handleDeletePermanent(item)}
                    aria-label={`Permanently delete ${item.title}`}
                    title="Delete permanently"
                    className="grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </ModalShell>
  );
}
