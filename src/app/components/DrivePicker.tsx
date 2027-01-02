import { useCallback, useEffect, useState } from 'react';
import { FileText, FolderOpen, Loader2, RefreshCw, Search } from 'lucide-react';
import { useGoogleWorkspace } from '../context/GoogleWorkspaceContext';
import { listDriveFiles, type DriveFileItem } from '../lib/googleWorkspaceApi';
import { formatDriveMimeLabel } from '../lib/googleWorkspaceHelpers';
import { GoogleSignInButton } from './GoogleSignInButton';
import { ModalShell, WorkspaceEmptyState } from './ui/WorkspacePrimitives';

interface DrivePickerProps {
  onPick: (value: { url: string; title: string; fileId?: string; mimeType?: string }) => void;
  onPickerOpen?: (open: boolean) => void;
  mimeFilter?: 'all' | 'docs' | 'sheets' | 'pdf' | 'docx';
  buttonLabel?: string;
}

export function DrivePicker({
  onPick,
  onPickerOpen,
  mimeFilter = 'docs',
  buttonLabel = 'Choose from Google Drive',
}: DrivePickerProps) {
  const { accessToken, isConnected, isSigningIn, connect, handleApiError } = useGoogleWorkspace();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const setModalOpen = useCallback((next: boolean) => {
    setOpen(next);
    onPickerOpen?.(next);
  }, [onPickerOpen]);

  const loadFiles = useCallback(async (token: string, searchText: string) => {
    setLoading(true);
    setError('');
    try {
      const items = await listDriveFiles(token, {
        query: searchText,
        mimeFilter,
        pageSize: 30,
      });
      setFiles(items);
    } catch (err) {
      setError(handleApiError(err));
      setFiles([]);
    } finally {
      setLoading(false);
    }
  }, [mimeFilter, handleApiError]);

  useEffect(() => {
    if (!open || !accessToken) return;
    const timer = window.setTimeout(() => {
      void loadFiles(accessToken, query);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [open, accessToken, query, loadFiles]);

  const handleSelect = (file: DriveFileItem) => {
    const isDoc = file.mimeType === 'application/vnd.google-apps.document';
    const url = isDoc
      ? `https://docs.google.com/document/d/${encodeURIComponent(file.id)}/edit`
      : file.webViewLink || `https://drive.google.com/file/d/${encodeURIComponent(file.id)}/view`;
    onPick({
      url,
      title: file.name,
      fileId: file.id,
      mimeType: file.mimeType,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium text-primary transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
      >
        <FolderOpen className="size-4" aria-hidden="true" />
        <span>{buttonLabel}</span>
      </button>

      {open && (
        <ModalShell
          title="Choose from Google Drive"
          subtitle={
            mimeFilter === 'docs'
              ? 'Select a Google Doc to link or preview inside Research Workspace.'
              : 'Select a file from your connected Google Drive.'
          }
          onClose={() => setModalOpen(false)}
          maxWidthClass="max-w-xl"
        >
          {!isConnected ? (
            <div className="space-y-4 py-4 text-center">
              <p className="mx-auto max-w-sm text-sm text-muted-foreground">
                Sign in with your Google account to browse and attach your Drive files directly. Your existing workspace account stays signed in.
              </p>
              <div className="flex justify-center">
                <GoogleSignInButton
                  onClick={() => void connect()}
                  loading={isSigningIn}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <input
                    type="search"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="Search your Google Drive…"
                    aria-label="Search Google Drive"
                    className="min-h-10 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => accessToken && void loadFiles(accessToken, query)}
                  disabled={loading}
                  aria-label="Refresh Drive files"
                  className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
                >
                  <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                </button>
              </div>

              {error && (
                <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </p>
              )}

              {loading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  <span>Loading your Google Drive…</span>
                </div>
              ) : files.length === 0 ? (
                <WorkspaceEmptyState
                  icon={<FolderOpen className="size-5" aria-hidden="true" />}
                  title="No matching files found"
                  description={query ? `No Drive files matched "${query}".` : 'No files are available in this Drive filter yet.'}
                />
              ) : (
                <ul className="max-h-80 divide-y divide-border overflow-y-auto rounded-lg border border-border">
                  {files.map(file => (
                    <li key={file.id}>
                      <button
                        type="button"
                        onClick={() => handleSelect(file)}
                        className="flex min-h-12 w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <FileText className="size-4 shrink-0 text-primary" aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">{file.name}</p>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            {formatDriveMimeLabel(file.mimeType)}
                            {file.modifiedTime ? ` · Updated ${new Date(file.modifiedTime).toLocaleDateString()}` : ''}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-medium text-primary">Select</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </ModalShell>
      )}
    </div>
  );
}
