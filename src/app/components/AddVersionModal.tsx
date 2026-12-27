import React, { useState, useEffect } from 'react';
import { X, Upload, Link2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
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
  const [storedPath, setStoredPath] = useState<string>();
  const currentUser = useCurrentUser();

  useEffect(() => {
    if (isOpen) {
      setTab('file');
      setFile(emptyFile);
      setLink(emptyLink);
      setSelectedFile(null);
      setUploading(false);
      setError('');
      setStoredPath(undefined);
    }
  }, [isOpen]);

  const linkUrl = safeWebUrl(link.url);
  const canSubmit = tab === 'file' ? !!selectedFile && selectedFile.name.toLowerCase().endsWith(`.${file.fileType.toLowerCase()}`) : !!linkUrl;
  const chooseFile = (picked: File | null) => {
    setStoredPath(undefined);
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
        base.storagePath = storedPath ?? await uploadFile(selectedFile);
        setStoredPath(base.storagePath);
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
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => { if (!uploading) onClose(); }}
            className="fixed inset-0 bg-black/50 z-50"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
          >
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col pointer-events-auto">

              {/* Header */}
              <div className="flex items-start justify-between px-6 py-5 border-b border-gray-100">
                <div>
                  <h2 className="font-semibold text-gray-800">Add Version</h2>
                  <p className="text-xs text-gray-400 mt-0.5 truncate max-w-[280px]">{sectionTitle} · v{nextVersion}</p>
                </div>
                <button
                  onClick={onClose} disabled={uploading} aria-label="Close version form"
                  className="text-gray-400 hover:text-gray-600 transition-colors p-2 rounded-full hover:bg-gray-100 flex-none"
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
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-all ${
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
                            className={`flex-1 py-2.5 text-xs font-semibold rounded-xl border-2 transition-all ${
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
                      <p className="text-xs text-gray-400">{file.fileType} files only</p>
                    </label>

                    <Field label="Change Note">
                      <textarea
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
                    <Field label="URL" required>
                      <input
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
                          className="px-2.5 py-1 text-xs text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>

                    <Field label="Change Note">
                      <textarea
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
              <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100">
                <p className="text-xs text-gray-400">
                  {canSubmit ? `Will save as v${nextVersion}` : tab === 'link' ? 'Enter a valid URL' : 'Choose a matching file'}
                </p>
                <div className="flex items-center gap-3">
                  <button
                    onClick={onClose} disabled={uploading}
                    className="px-4 py-2.5 text-sm text-gray-500 hover:text-gray-700 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSubmit}
                    disabled={!canSubmit || uploading}
                    className="px-5 py-2.5 text-sm font-medium bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
                  >
                    {uploading ? 'Saving…' : tab === 'file' ? 'Upload' : 'Add Link'}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">
        {label}{required && <span className="text-blue-500 ml-0.5">*</span>}
      </label>
      {children}
    </div>
  );
}
