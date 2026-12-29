import React, { useRef, useState } from 'react';
import { X } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';
import type { CreateProjectData } from '../context/ProjectsContext';
export type { CreateProjectData } from '../context/ProjectsContext';

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (data: CreateProjectData) => void | Promise<void>;
}

const FIELDS = [
  'Computer Science',
  'Biology',
  'Psychology',
  'Engineering',
  'Environmental Science',
  'Education',
  'Medicine',
  'Business',
  'Social Sciences',
  'Other',
];

const defaultForm = { title: '', description: '', field: '' };
const inputClass = 'min-h-11 w-full rounded-lg border border-input bg-input-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

export function CreateProjectModal({ isOpen, onClose, onCreate }: CreateProjectModalProps) {
  const [form, setForm] = useState(defaultForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const returnFocus = useRef<HTMLElement | null>(null);

  const set = (k: keyof typeof defaultForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm(f => ({ ...f, [k]: e.target.value }));

  const handleCreate = async () => {
    if (!canCreate || saving) return;
    setSaving(true);
    setError('');
    try {
      await onCreate({ title: form.title.trim(), description: form.description.trim(), field: form.field });
      setForm(defaultForm);
      onClose();
    } catch {
      setError('Project could not be created. Your details are still here; please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    if (saving) return;
    setForm(defaultForm);
    setError('');
    onClose();
  };

  const canCreate = form.title.trim() !== '' && form.field !== '';

  return (
    <Dialog.Root open={isOpen} onOpenChange={open => { if (!open) handleClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px]" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-xl"
          onOpenAutoFocus={() => { returnFocus.current = document.activeElement as HTMLElement | null; }}
          onCloseAutoFocus={event => { event.preventDefault(); if (returnFocus.current?.isConnected) returnFocus.current.focus(); }}
          onEscapeKeyDown={event => { if (saving) event.preventDefault(); }}
          onPointerDownOutside={event => { if (saving) event.preventDefault(); }}
        >
          <form onSubmit={event => { event.preventDefault(); void handleCreate(); }} className="flex max-h-[calc(100dvh-2rem)] flex-col">

            {/* Header */}
            <div className="flex flex-none items-center justify-between border-b border-border px-6 py-5">
              <div>
                <Dialog.Title className="font-serif text-2xl text-foreground">New research project</Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-muted-foreground">Give your project a name and choose a field.</Dialog.Description>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close project form"
                disabled={saving}
                className="grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div
              className="flex-1 space-y-4 overflow-y-auto px-6 py-5"
              style={{ scrollbarWidth: 'thin' }}
            >
              <div>
                <label htmlFor="new-project-title" className="mb-1.5 block text-sm font-semibold text-foreground">
                  Project title
                </label>
                <input
                  id="new-project-title"
                  required
                  type="text"
                  value={form.title}
                  onChange={set('title')}
                  placeholder="e.g. Smart Parking System Using IoT"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="new-project-field" className="mb-1.5 block text-sm font-semibold text-foreground">
                  Research field
                </label>
                <select
                  id="new-project-field"
                  required
                  value={form.field}
                  onChange={set('field')}
                  className={inputClass}
                >
                  <option value="">Select a field</option>
                  {FIELDS.map(f => <option key={f}>{f}</option>)}
                </select>
              </div>

              <div>
                <label htmlFor="new-project-description" className="mb-1.5 block text-sm font-semibold text-foreground">
                  Description <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <textarea
                  id="new-project-description"
                  value={form.description}
                  onChange={set('description')}
                  placeholder="Brief overview of what your research is about…"
                  rows={3}
                  className={`${inputClass} resize-y py-2.5`}
                />
              </div>

              {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
            </div>

            {/* Footer */}
            <div className="flex flex-none flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/40 px-6 py-4">
              <p className="text-xs text-muted-foreground">Private to your account</p>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleClose}
                  className="min-h-11 rounded-lg px-3.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!canCreate || saving}
                  className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
                >
                  {saving ? 'Creating…' : 'Create project'}
                </button>
              </div>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
