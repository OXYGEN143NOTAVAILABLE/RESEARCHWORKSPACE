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
const inputClass = 'min-h-11 w-full rounded-lg border border-[#a8b7ad] bg-gray-50 px-3 text-sm text-gray-900 placeholder:text-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#56846f]';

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
          <Dialog.Overlay className="fixed inset-0 z-50 bg-[#101f19]/60" />
          <Dialog.Content
            className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl"
            onOpenAutoFocus={() => { returnFocus.current = document.activeElement as HTMLElement | null; }}
            onCloseAutoFocus={event => { event.preventDefault(); if (returnFocus.current?.isConnected) returnFocus.current.focus(); }}
            onEscapeKeyDown={event => { if (saving) event.preventDefault(); }}
            onPointerDownOutside={event => { if (saving) event.preventDefault(); }}
          >
            <form onSubmit={event => { event.preventDefault(); void handleCreate(); }} className="flex max-h-[calc(100dvh-2rem)] flex-col">

              {/* Header */}
              <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 flex-none">
                <div>
                  <Dialog.Title className="font-serif text-2xl text-gray-900">New research project</Dialog.Title>
                  <Dialog.Description className="mt-1 text-sm text-gray-700">Give your project a name and choose a field.</Dialog.Description>
                </div>
                <button
                  type="button" onClick={handleClose} aria-label="Close project form" disabled={saving}
                  className="grid size-11 shrink-0 place-items-center rounded-lg text-gray-700 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-[#56846f]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div
                className="flex-1 overflow-y-auto px-6 py-5 space-y-4"
                style={{ scrollbarWidth: 'thin', scrollbarColor: '#cbd5e0 transparent' }}
              >
                {/* Title */}
                <div>
                  <label htmlFor="new-project-title" className="mb-1.5 block text-sm font-semibold text-gray-900">
                    Project title
                  </label>
                  <input
                    id="new-project-title" required
                    type="text"
                    value={form.title}
                    onChange={set('title')}
                    placeholder="e.g. Smart Parking System Using IoT"
                    className={inputClass}
                  />
                </div>

                {/* Field */}
                <div>
                  <label htmlFor="new-project-field" className="mb-1.5 block text-sm font-semibold text-gray-900">
                    Research field
                  </label>
                  <select
                    id="new-project-field" required
                    value={form.field}
                    onChange={set('field')}
                    className={inputClass}
                  >
                    <option value="">Select a field</option>
                    {FIELDS.map(f => <option key={f}>{f}</option>)}
                  </select>
                </div>

                {/* Description */}
                <div>
                  <label htmlFor="new-project-description" className="mb-1.5 block text-sm font-semibold text-gray-900">
                    Description <span className="font-normal text-gray-700">(optional)</span>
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

                {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
              </div>

              {/* Footer */}
              <div className="flex flex-none flex-wrap items-center justify-between gap-2 border-t border-gray-200 px-6 py-4">
                <p className="text-sm text-gray-700">Private to your account</p>
                <div className="flex items-center gap-3">
                  <button type="button" disabled={saving} onClick={handleClose} className="min-h-11 rounded-lg px-3 text-sm text-gray-700 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-[#56846f]">
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!canCreate || saving}
                    className="min-h-11 rounded-lg bg-[#285648] px-4 text-sm font-semibold text-white hover:bg-[#183832] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#56846f] disabled:cursor-not-allowed disabled:bg-[#546d61]"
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
