import React, { useState, useEffect, useRef } from 'react';
import { X, Upload, Link2 } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';
import { PaperVersion } from '../data/paper';
import { safeWebUrl, uploadFile } from '../utils/api';
import { useCurrentUser } from '../context/CurrentUser';

type Tab = 'file' | 'link';

const FILE_TYPES = ['PDF', 'DOCX', 'PPTX'] as const;

interface AddVersionModalProps {
  isOpen: boolean;
  sectionTitle: string;
  nextVersion: number;
  onClose: () => void;
  onAdd: (version: PaperVersion) => Promise<void>;
}

const emptyFile = { fileType: 'PDF', changeNote: '' };
const emptyLink = { url: '', changeNote: '' };

export function AddVersionModal({ isOpen, sectionTitle, nextVersion, onClose, onAdd }: AddVersionModalProps) {
  const [tab, setTab] = useState<Tab>('file');
  const [file, setFile] = useState(emptyFile);
  const [link, setLink] = useState(emptyLink);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [storedFileId, setStoredFileId] = useState<string>();
  const returnFocus = useRef<HTMLElement | null>(null);
  const currentUser = useCurrentUser();

  useEffect(() => {
    if (isOpen) {
      setTab('file');
      setFile(emptyFile);
      setLink(emptyLink);
      setSelectedFile(null);
      setUploading(false);
      setError('');
      setStoredFileId(undefined);
    }
  }, [isOpen]);

  const linkUrl = safeWebUrl(link.url);
  const canSubmit = tab === 'file' ? !!selectedFile && selectedFile.name.toLowerCase().endsWith(`.${file.fileType.toLowerCase()}`) : !!linkUrl;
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
      versionNumber: nextVersion,
      type: tab,
      uploadedBy: currentUser.name,
      uploadedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      changeNote: (tab === 'file' ? file.changeNote : link.changeNote).trim() || undefined,
      url: tab === 'link' ? linkUrl! : '',
    };
    try {
      if (tab === 'file' && selectedFile) {
        base.fileType = file.fileType;
        base.fileId = storedFileId ?? await uploadFile(selectedFile);
        setStoredFileId(base.fileId);
      }
      await onAdd(base);
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Version could not be saved. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={open => { if (!open && !uploading) onClose(); }}>
      <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content
            className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-xl"
            onOpenAutoFocus={() => { returnFocus.current = document.activeElement as HTMLElement | null; }}
            onCloseAutoFocus={event => { event.preventDefault(); if (returnFocus.current?.isConnected) returnFocus.current.focus(); }}
            onEscapeKeyDown={event => { if (uploading) event.preventDefault(); }}
            onPointerDownOutside={event => { if (uploading) event.preventDefault(); }}
          >
            <div className="flex max-h-[calc(100dvh-2rem)] flex-col overflow-y-auto">

              {/* Header */}
              <div className="flex items-start justify-between px-6 py-5 border-b border-gray-100">
                <div>
                  <Dialog.Title className="font-serif text-2xl text-foreground">Add version</Dialog.Title>
                  <Dialog.Description className="mt-1 text-sm text-muted-foreground">{sectionTitle} · v{nextVersion}</Dialog.Description>
                </div>
                <button
                  onClick={onClose} disabled={uploading} aria-label="Close version form"
                  className="grid size-11 shrink-0 place-items-center rounded-lg text-foreground hover:bg-muted"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Tab toggle */}
              <div className="px-6 pt-4">
                <div className="flex bg-gray-100 rounded-xl p-1 gap-1">
                  {(['file', 'link'] as const).map(t => (
                    <button
                      key={t}
                      onClick={() => { setError(''); setTab(t); }} disabled={uploading} aria-pressed={tab === t}
                      className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg text-sm font-medium ${
                        tab === t ? 'bg-white shadow-sm text-gray-800' : 'text-gray-500 hover:text-gray-700'
                      }`}
                    >
                      {t === 'file'
                        ? <><Upload className="w-3 h-3" /> Upload File</>
                        : <><Link2 className="w-3 h-3" /> Add Link</>
                      }
                    </button>
                  ))}
                </div>
              </div>

              {/* Body */}
              <div className="px-6 py-5 space-y-4">
                {tab === 'file' ? (
                  <>
                    <Field label="File Type" required>
                      <div className="flex gap-2">
                        {FILE_TYPES.map(ft => (
                          <button
                            key={ft}
                            onClick={() => setFile(f => ({ ...f, fileType: ft }))} disabled={uploading} aria-pressed={file.fileType === ft}
                            className={`min-h-11 flex-1 rounded-lg border-2 text-sm font-semibold ${
                              file.fileType === ft
                                ? 'border-blue-500 bg-blue-50 text-blue-600'
                                : 'border-gray-200 text-gray-500 hover:border-gray-300'
                            }`}
                          >
                            {ft}
                          </button>
                        ))}
                      </div>
                    </Field>

                    {/* File drop zone */}
                    <label
                      onDragOver={e => e.preventDefault()}
                      onDrop={e => { e.preventDefault(); if (!uploading) chooseFile(e.dataTransfer.files[0] ?? null); }}
                      className="border-2 border-dashed border-gray-200 rounded-xl p-8 flex flex-col items-center gap-2 text-center hover:border-blue-300 hover:bg-blue-50 focus-within:ring-2 focus-within:ring-blue-600 transition-all cursor-pointer"
                    >
                      <input
                        type="file"
                        className="sr-only"
                        aria-label="Choose a paper file"
                        disabled={uploading}
                        accept=".pdf,.docx,.pptx"
                        onChange={e => chooseFile(e.target.files?.[0] ?? null)}
                      />
                      <Upload className={`w-6 h-6 ${selectedFile ? 'text-blue-500' : 'text-gray-300'}`} />
                      {selectedFile ? (
                        <p className="text-sm font-medium text-blue-600 break-all">{selectedFile.name}</p>
                      ) : (
                        <p className="text-sm text-gray-500">
                          <span className="font-medium text-blue-600">Click to upload</span> or drag & drop
                        </p>
                      )}
                      <p className="text-sm text-muted-foreground">{file.fileType} · up to 20 MB</p>
                    </label>

                    <Field label="Change note" htmlFor="version-file-note">
                      <textarea
                        id="version-file-note"
                        value={file.changeNote}
                        onChange={e => setFile(f => ({ ...f, changeNote: e.target.value }))}
                        placeholder="What changed in this version? (optional)"
                        rows={2}
                        className="w-full px-3 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50 text-gray-800 placeholder-gray-400 resize-none"
                      />
                    </Field>
                  </>
                ) : (
                  <>
                    <Field label="URL" htmlFor="version-url" required>
                      <input
                        id="version-url"
                        type="url"
                        value={link.url}
                        onChange={e => setLink(l => ({ ...l, url: e.target.value }))}
                        placeholder="https://docs.google.com/document/d/..."
                        autoFocus
                        className="w-full px-3 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50 text-gray-800 placeholder-gray-400"
                      />
                    </Field>

                    <div className="flex gap-2 flex-wrap">
                      {['Google Docs', 'Overleaf', 'Notion', 'Other'].map(preset => (
                        <button
                          key={preset}
                          onClick={() => {
                            const urls: Record<string, string> = {
                              'Google Docs': 'https://docs.google.com/document/d/',
                              'Overleaf': 'https://www.overleaf.com/project/',
                              'Notion': 'https://www.notion.so/',
                              'Other': '',
                            };
                            setLink(l => ({ ...l, url: urls[preset] ?? '' }));
                          }}
                          className="min-h-11 rounded-lg border border-border px-2.5 text-sm text-muted-foreground hover:bg-muted"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>

                    <Field label="Change note" htmlFor="version-link-note">
                      <textarea
                        id="version-link-note"
                        value={link.changeNote}
                        onChange={e => setLink(l => ({ ...l, changeNote: e.target.value }))}
                        placeholder="What changed in this version? (optional)"
                        rows={2}
                        className="w-full px-3 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50 text-gray-800 placeholder-gray-400 resize-none"
                      />
                    </Field>
                  </>
                )}
              </div>

              {error && <p role="alert" className="px-6 pb-4 text-sm text-red-700">{error}</p>}
              {/* Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-6 py-4">
                <p className="text-sm text-muted-foreground">
                  {canSubmit ? `Will save as v${nextVersion}` : tab === 'link' ? 'Enter a valid URL' : 'Choose a matching file'}
                </p>
                <div className="flex items-center gap-3">
                  <button
                    onClick={onClose} disabled={uploading}
                    className="min-h-11 rounded-lg px-4 text-sm text-foreground hover:bg-muted"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSubmit}
                    disabled={!canSubmit || uploading}
                    className="min-h-11 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:brightness-95 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
                  >
                    {uploading ? 'Saving…' : tab === 'file' ? 'Upload' : 'Add Link'}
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
