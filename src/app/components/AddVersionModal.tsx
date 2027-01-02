import React, { useState, useEffect, useRef } from 'react';
import { X, Upload, Link2 } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';
import { PaperVersion } from '../data/paper';
import { safeWebUrl, uploadFile } from '../utils/api';
import { useCurrentUser } from '../context/CurrentUser';
import { DrivePicker } from './DrivePicker';
import { WorkspaceSelect } from './ui/WorkspacePrimitives';

type Tab = 'file' | 'link';

const FILE_TYPES = ['PDF', 'DOCX', 'PPTX'] as const;

interface AddVersionModalProps {
  isOpen: boolean;
  sectionTitle: string;
  nextVersion: number;
  onClose: () => void;
  onAdd: (version: PaperVersion) => Promise<void>;
  allowUpload?: boolean;
  sectionOptions?: Array<{ id: string; title: string }>;
  selectedSectionId?: string;
  onSectionChange?: (sectionId: string) => void;
  onAutoSplitFile?: (
    file: File,
    fileType: 'PDF' | 'DOCX',
    fileId: string,
    changeNote?: string,
  ) => Promise<{ split: boolean; count: number }>;
  defaultAutoSplit?: boolean;
}

const emptyFile = { fileType: 'PDF', changeNote: '' };
const emptyLink = { url: '', changeNote: '', title: '' };

export function AddVersionModal({
  isOpen,
  sectionTitle,
  nextVersion,
  onClose,
  onAdd,
  allowUpload = true,
  sectionOptions,
  selectedSectionId,
  onSectionChange,
  onAutoSplitFile,
  defaultAutoSplit = false,
}: AddVersionModalProps) {
  const [tab, setTab] = useState<Tab>(allowUpload ? 'file' : 'link');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [file, setFile] = useState(emptyFile);
  const [link, setLink] = useState(emptyLink);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [autoSplit, setAutoSplit] = useState(Boolean(defaultAutoSplit));
  const [uploading, setUploading] = useState(false);
  const [phaseLabel, setPhaseLabel] = useState('Saving…');
  const [error, setError] = useState('');
  const [storedFileId, setStoredFileId] = useState<string>();
  const returnFocus = useRef<HTMLElement | null>(null);
  const currentUser = useCurrentUser();

  useEffect(() => {
    if (isOpen) {
      setTab(allowUpload ? 'file' : 'link');
      setPickerOpen(false);
      setFile(emptyFile);
      setLink(emptyLink);
      setSelectedFile(null);
      setAutoSplit(Boolean(defaultAutoSplit));
      setUploading(false);
      setPhaseLabel('Saving…');
      setError('');
      setStoredFileId(undefined);
    }
  }, [isOpen, allowUpload, defaultAutoSplit]);

  const linkUrl = safeWebUrl(link.url);
  const detectedFileType = FILE_TYPES.find(ft => selectedFile?.name.toLowerCase().endsWith(`.${ft.toLowerCase()}`));
  const validFile =
    !!selectedFile &&
    !!detectedFileType &&
    selectedFile.size > 0 &&
    selectedFile.size <= 20 * 1024 * 1024;
  const canSubmit = tab === 'file' ? allowUpload && validFile : !!linkUrl;
  const chooseFile = (picked: File | null) => {
    setStoredFileId(undefined);
    setSelectedFile(picked);
    const type = FILE_TYPES.find(ft => picked?.name.toLowerCase().endsWith(`.${ft.toLowerCase()}`));
    if (type) setFile(previous => ({ ...previous, fileType: type }));
    setError(picked && (!type || !picked.size || picked.size > 20 * 1024 * 1024) ? 'Choose a non-empty PDF, DOCX, or PPTX up to 20 MB.' : '');
  };

  const handleSubmit = async () => {
    if (!canSubmit || uploading) return;
    if (tab === 'file' && !validFile) {
      setError('Choose a non-empty PDF, DOCX, or PPTX up to 20 MB.');
      return;
    }
    setError('');
    setUploading(true);
    setPhaseLabel(tab === 'file' ? 'Uploading…' : 'Saving…');
    const base: PaperVersion = {
      versionNumber: nextVersion,
      type: tab,
      uploadedBy: currentUser.name,
      uploadedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      changeNote: (tab === 'file' ? file.changeNote : link.changeNote).trim() || undefined,
      url: tab === 'link' ? linkUrl! : '',
      title: tab === 'link' ? link.title.trim() || undefined : undefined,
    };
    try {
      if (tab === 'file' && selectedFile && detectedFileType) {
        base.fileType = detectedFileType;
        const fileId = storedFileId ?? await uploadFile(selectedFile);
        setStoredFileId(fileId);
        base.fileId = fileId;

        if (autoSplit && onAutoSplitFile && (detectedFileType === 'PDF' || detectedFileType === 'DOCX')) {
          setPhaseLabel('Separating chapters…');
          const outcome = await onAutoSplitFile(
            selectedFile,
            detectedFileType,
            fileId,
            file.changeNote.trim() || undefined,
          );
          if (outcome.split) {
            onClose();
            return;
          }
          setPhaseLabel('Saving…');
        }
      }
      await onAdd(base);
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Version could not be saved. Please try again.');
    } finally {
      setUploading(false);
      setPhaseLabel('Saving…');
    }
  };

  return (
    <Dialog.Root open={isOpen} modal={!pickerOpen} onOpenChange={open => { if (!open && !uploading && !pickerOpen) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px]" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-xl"
          onOpenAutoFocus={() => { returnFocus.current = document.activeElement as HTMLElement | null; }}
          onCloseAutoFocus={event => { event.preventDefault(); if (returnFocus.current?.isConnected) returnFocus.current.focus(); }}
          onEscapeKeyDown={event => { if (uploading || pickerOpen) event.preventDefault(); }}
          onInteractOutside={event => { if (uploading || pickerOpen) event.preventDefault(); }}
        >
          <div className="flex max-h-[calc(100dvh-2rem)] flex-col overflow-y-auto">

            {/* Header */}
            <div className="flex items-start justify-between border-b border-border px-6 py-5">
              <div>
                <Dialog.Title className="font-serif text-2xl text-foreground">Upload version</Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-muted-foreground tabular-nums">{sectionTitle} · v{nextVersion}</Dialog.Description>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={uploading || pickerOpen}
                aria-label="Close version form"
                className="grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Tab toggle */}
            <div className="px-6 pt-4">
              <div className="flex gap-1 rounded-lg border border-border bg-muted p-1">
                {(allowUpload ? ['file', 'link'] as const : ['link'] as const).map(t => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => { setError(''); setTab(t); }}
                    disabled={uploading || pickerOpen}
                    aria-pressed={tab === t}
                    className={`flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-md text-sm font-medium transition-colors ${
                      tab === t ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {t === 'file'
                      ? <><Upload className="h-3.5 w-3.5" /> Upload File</>
                      : <><Link2 className="h-3.5 w-3.5" /> Add Link</>
                    }
                  </button>
                ))}
              </div>
            </div>

            {/* Body */}
            <div className="space-y-4 px-6 py-5">
              {sectionOptions && sectionOptions.length > 1 && selectedSectionId && onSectionChange && (
                <Field label="Chapter / Section">
                  <WorkspaceSelect
                    value={selectedSectionId}
                    onValueChange={value => {
                      setError('');
                      onSectionChange(value);
                    }}
                    disabled={uploading || pickerOpen}
                    ariaLabel="Target chapter or section"
                    options={sectionOptions.map(s => ({ value: s.id, label: s.title }))}
                    triggerClassName="min-h-10 w-full text-sm font-normal"
                  />
                </Field>
              )}

              {tab === 'file' ? (
                <>
                  {/* File drop zone (type auto-detected from file extension) */}
                  <label
                    onDragOver={e => e.preventDefault()}
                    onDrop={e => { e.preventDefault(); if (!uploading) chooseFile(e.dataTransfer.files[0] ?? null); }}
                    className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-muted/30 p-7 text-center transition-colors hover:border-primary/60 hover:bg-accent/40 focus-within:ring-2 focus-within:ring-ring"
                  >
                    <input
                      type="file"
                      className="sr-only"
                      aria-label="Choose a paper file"
                      disabled={uploading}
                      accept=".pdf,.docx,.pptx"
                      onChange={e => chooseFile(e.target.files?.[0] ?? null)}
                    />
                    <Upload className={`h-6 w-6 ${selectedFile ? 'text-primary' : 'text-muted-foreground'}`} />
                    {selectedFile ? (
                      <p className="break-all text-sm font-medium text-primary">
                        {selectedFile.name}{detectedFileType ? ` (${detectedFileType})` : ''}
                      </p>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        <span className="font-medium text-primary">Click to upload</span> or drag &amp; drop
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">PDF, DOCX, or PPTX · up to 20 MB</p>
                  </label>

                  {onAutoSplitFile && selectedFile && (detectedFileType === 'PDF' || detectedFileType === 'DOCX') && (
                    <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-sm">
                      <input
                        type="checkbox"
                        checked={autoSplit}
                        disabled={uploading}
                        onChange={e => setAutoSplit(e.target.checked)}
                        className="mt-0.5 size-4 accent-primary"
                      />
                      <span className="space-y-0.5">
                        <span className="block font-medium text-foreground">Automatically separate chapters if multiple are found</span>
                        <span className="block text-xs text-muted-foreground">Keeps the original {detectedFileType} format and maps each chapter into its own section.</span>
                      </span>
                    </label>
                  )}

                  <Field label="What changed?" htmlFor="version-file-note">
                    <textarea
                      id="version-file-note"
                      value={file.changeNote}
                      onChange={e => setFile(f => ({ ...f, changeNote: e.target.value }))}
                      placeholder="e.g., Revised methodology after adviser feedback"
                      rows={2}
                      className="w-full resize-none rounded-lg border border-input bg-input-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </Field>
                </>
              ) : (
                <>
                  <DrivePicker onPickerOpen={setPickerOpen} onPick={picked => setLink(current => ({ ...current, ...picked }))} />
                  <Field label="Paste a link" htmlFor="version-url" required>
                    <input
                      id="version-url"
                      type="url"
                      value={link.url}
                      onChange={e => setLink(l => ({ ...l, url: e.target.value, title: '' }))}
                      placeholder="https://docs.google.com/document/d/..."
                      autoFocus
                      className="min-h-11 w-full rounded-lg border border-input bg-input-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </Field>

                  {link.title && <p className="wrap-anywhere text-sm font-medium text-foreground">{link.title}</p>}

                  <Field label="What changed?" htmlFor="version-link-note">
                    <textarea
                      id="version-link-note"
                      value={link.changeNote}
                      onChange={e => setLink(l => ({ ...l, changeNote: e.target.value }))}
                      placeholder="e.g., Updated Chapter 2 sources in Google Docs"
                      rows={2}
                      className="w-full resize-none rounded-lg border border-input bg-input-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </Field>
                </>
              )}
            </div>

            {error && <p role="alert" className="px-6 pb-4 text-sm font-medium text-destructive">{error}</p>}
            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/40 px-6 py-4">
              <p className="text-xs text-muted-foreground tabular-nums">
                {canSubmit ? `Will save as v${nextVersion}` : tab === 'link' ? 'Enter a valid URL' : 'Choose a matching file'}
              </p>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={uploading || pickerOpen}
                  className="min-h-11 rounded-lg px-4 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={!canSubmit || uploading || pickerOpen}
                  className="min-h-11 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
                >
                  {uploading ? phaseLabel : tab === 'file' ? 'Upload' : 'Add Link'}
                </button>
              </div>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Field({ label, htmlFor, required, children }: { label: string; htmlFor?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      {htmlFor ? <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold">{label}{required && ' *'}</label> : <p className="mb-1.5 text-sm font-semibold">{label}</p>}
      {children}
    </div>
  );
}
