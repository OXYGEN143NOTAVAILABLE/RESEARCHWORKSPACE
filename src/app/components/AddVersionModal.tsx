import React, { useState, useEffect, useRef } from 'react';
import { X, Upload, Link2, FilePenLine } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';
import type { PaperSection, PaperVersion } from '../data/paper';
import { safeWebUrl, uploadFile } from '../utils/api';
import { useCurrentUser } from '../context/CurrentUser';
import { DrivePicker } from './DrivePicker';

type Tab = 'file' | 'link';

const FILE_TYPES = ['PDF', 'DOCX', 'PPTX'] as const;

interface AddVersionModalProps {
  isOpen: boolean;
  sectionTitle: string;
  nextVersion: number;
  sections?: PaperSection[];
  selectedSectionId?: string;
  onSelectSection?: (sectionId: string) => void;
  onStartDraft?: (sectionId: string) => void;
  onClose: () => void;
  onAdd: (version: PaperVersion, targetSectionId?: string) => Promise<void>;
  allowUpload?: boolean;
}

const emptyFile = { fileType: 'PDF', changeNote: '' };
const emptyLink = { url: '', changeNote: '', title: '' };

export function AddVersionModal({
  isOpen,
  sectionTitle,
  nextVersion,
  sections,
  selectedSectionId,
  onSelectSection,
  onStartDraft,
  onClose,
  onAdd,
  allowUpload = true,
}: AddVersionModalProps) {
  const [tab, setTab] = useState<Tab>(allowUpload ? 'file' : 'link');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [file, setFile] = useState(emptyFile);
  const [link, setLink] = useState(emptyLink);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [storedFileId, setStoredFileId] = useState<string>();
  const [internalSectionId, setInternalSectionId] = useState<string>(selectedSectionId ?? sections?.[0]?.id ?? '');
  const returnFocus = useRef<HTMLElement | null>(null);
  const currentUser = useCurrentUser();

  useEffect(() => {
    if (isOpen) {
      setTab(allowUpload ? 'file' : 'link');
      setPickerOpen(false);
      setFile(emptyFile);
      setLink(emptyLink);
      setSelectedFile(null);
      setUploading(false);
      setError('');
      setStoredFileId(undefined);
      setInternalSectionId(selectedSectionId ?? sections?.[0]?.id ?? '');
    }
  }, [isOpen, allowUpload, selectedSectionId, sections]);

  const effectiveSectionId = selectedSectionId ?? internalSectionId;
  const activeSection = sections?.find(s => s.id === effectiveSectionId);
  const effectiveTitle = activeSection?.title ?? sectionTitle;
  const effectiveNextVersion = activeSection
    ? 1 + Math.max(0, ...activeSection.versions.map(v => v.versionNumber))
    : nextVersion;

  const handleSectionChange = (nextId: string) => {
    setInternalSectionId(nextId);
    onSelectSection?.(nextId);
  };

  const linkUrl = safeWebUrl(link.url);
  const canSubmit = tab === 'file'
    ? allowUpload && !!selectedFile && selectedFile.name.toLowerCase().endsWith(`.${file.fileType.toLowerCase()}`)
    : !!linkUrl;

  const chooseFile = (picked: File | null) => {
    setStoredFileId(undefined);
    setSelectedFile(picked);
    const type = FILE_TYPES.find(ft => picked?.name.toLowerCase().endsWith(`.${ft.toLowerCase()}`));
    if (type) setFile(previous => ({ ...previous, fileType: type }));
    setError(picked && (!type || !picked.size || picked.size > 20 * 1024 * 1024) ? 'Choose a non-empty PDF, DOCX, or PPTX up to 20 MB.' : '');
  };

  const handleSubmit = async () => {
    if (!canSubmit || uploading) return;
    if (tab === 'file' && (!selectedFile?.size || selectedFile.size > 20 * 1024 * 1024)) {
      setError('Choose a non-empty PDF, DOCX, or PPTX up to 20 MB.');
      return;
    }
    setError('');
    setUploading(true);
    const base: PaperVersion = {
      versionNumber: effectiveNextVersion,
      type: tab,
      uploadedBy: currentUser.name,
      uploadedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      changeNote: (tab === 'file' ? file.changeNote : link.changeNote).trim() || undefined,
      url: tab === 'link' ? linkUrl! : '',
      title: tab === 'link' ? link.title.trim() || undefined : selectedFile?.name || undefined,
    };
    try {
      if (tab === 'file' && selectedFile) {
        base.fileType = file.fileType;
        base.fileId = storedFileId ?? await uploadFile(selectedFile);
        setStoredFileId(base.fileId);
      }
      await onAdd(base, effectiveSectionId || undefined);
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Version could not be saved. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog.Root open={isOpen} modal={!pickerOpen} onOpenChange={open => { if (!open && !uploading && !pickerOpen) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px]" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-xl"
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
                <Dialog.Description className="mt-1 text-sm text-muted-foreground tabular-nums">
                  {effectiveTitle} · saves as v{effectiveNextVersion}
                </Dialog.Description>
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

            {/* Target section picker (prevents blind uploads) */}
            {sections && sections.length > 0 && (
              <div className="border-b border-border bg-muted/25 px-6 py-3.5">
                <label htmlFor="version-target-section" className="mb-1.5 block text-xs font-semibold text-foreground">
                  Target chapter
                </label>
                <select
                  id="version-target-section"
                  aria-label="Target chapter"
                  value={effectiveSectionId}
                  disabled={uploading || pickerOpen}
                  onChange={e => handleSectionChange(e.target.value)}
                  className="min-h-10 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {sections.map(section => {
                    const current = section.versions[0]?.versionNumber ?? 0;
                    const maxVersion = section.versions.reduce((max, v) => Math.max(max, v.versionNumber), 0);
                    const nextNum = maxVersion + 1;
                    const suffix = current > 0 ? `v${current} → v${nextNum}` : 'new v1';
                    return (
                      <option key={section.id} value={section.id}>
                        {section.title} ({suffix})
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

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
                      ? <><Upload className="h-3.5 w-3.5" /> Upload file</>
                      : <><Link2 className="h-3.5 w-3.5" /> External link</>
                    }
                  </button>
                ))}
              </div>
            </div>

            {/* Body */}
            <div className="space-y-4 px-6 py-5">
              {tab === 'file' ? (
                <>
                  {/* File drop zone */}
                  <label
                    onDragOver={e => e.preventDefault()}
                    onDrop={e => { e.preventDefault(); if (!uploading) chooseFile(e.dataTransfer.files[0] ?? null); }}
                    className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center transition-colors hover:border-primary/60 hover:bg-accent/40 focus-within:ring-2 focus-within:ring-ring"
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
                      <p className="break-all text-sm font-medium text-primary">{selectedFile.name}</p>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        <span className="font-medium text-primary">Click to upload</span> or drag &amp; drop a {file.fileType}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">PDF, DOCX, or PPTX · up to 20 MB</p>
                  </label>

                  <Field label="File format">
                    <div className="flex gap-2">
                      {FILE_TYPES.map(ft => (
                        <button
                          key={ft}
                          type="button"
                          onClick={() => setFile(f => ({ ...f, fileType: ft }))}
                          disabled={uploading}
                          aria-pressed={file.fileType === ft}
                          className={`min-h-10 flex-1 rounded-lg border text-xs font-semibold transition-colors ${
                            file.fileType === ft
                              ? 'border-primary bg-accent text-accent-foreground'
                              : 'border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground'
                          }`}
                        >
                          {ft}
                        </button>
                      ))}
                    </div>
                  </Field>

                  <Field label="What changed?" htmlFor="version-file-note">
                    <textarea
                      id="version-file-note"
                      value={file.changeNote}
                      onChange={e => setFile(f => ({ ...f, changeNote: e.target.value }))}
                      placeholder="Summarize your edits like a commit note (e.g., Added 12 literature sources, revised sample size in Table 2)"
                      rows={2}
                      className="w-full resize-none rounded-lg border border-input bg-input-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </Field>
                </>
              ) : (
                <>
                  <DrivePicker onPickerOpen={setPickerOpen} onPick={picked => setLink(current => ({ ...current, ...picked }))} />
                  <Field label="Document link" htmlFor="version-url" required>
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
                      placeholder="Summarize what changed in this linked revision…"
                      rows={2}
                      className="w-full resize-none rounded-lg border border-input bg-input-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </Field>
                </>
              )}

              {onStartDraft && effectiveSectionId && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 text-xs">
                  <span className="text-muted-foreground">Prefer drafting directly inside Research Workspace?</span>
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => {
                      onClose();
                      onStartDraft(effectiveSectionId);
                    }}
                    className="inline-flex min-h-8 shrink-0 items-center gap-1 font-semibold text-primary hover:underline"
                  >
                    <FilePenLine className="size-3.5" aria-hidden="true" />
                    Write draft
                  </button>
                </div>
              )}
            </div>

            {error && <p role="alert" className="px-6 pb-4 text-sm font-medium text-destructive">{error}</p>}

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/40 px-6 py-4">
              <p className="text-xs text-muted-foreground tabular-nums">
                {canSubmit ? `Saves to ${effectiveTitle} as v${effectiveNextVersion}` : tab === 'link' ? 'Enter a valid URL' : 'Choose a matching file'}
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
                  {uploading ? 'Saving…' : tab === 'file' ? `Commit v${effectiveNextVersion}` : `Link v${effectiveNextVersion}`}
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
