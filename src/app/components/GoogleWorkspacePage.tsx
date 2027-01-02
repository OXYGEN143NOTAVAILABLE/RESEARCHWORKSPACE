import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Cloud,
  ExternalLink,
  FilePlus2,
  FileText,
  FolderOpen,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { useGoogleWorkspace } from '../context/GoogleWorkspaceContext';
import {
  createGmailDraft,
  createGoogleDocWithText,
  getGmailMessageFull,
  getGoogleDoc,
  listDriveFiles,
  listGmailMessages,
  sendGmailMessage,
  trashDriveFile,
  trashGmailMessage,
  uploadFileToDrive,
  type DriveFileItem,
  type GmailMessageSummary,
  type LoadedGoogleDoc,
} from '../lib/googleWorkspaceApi';
import { formatDriveMimeLabel } from '../lib/googleWorkspaceHelpers';
import { GoogleSignInButton } from './GoogleSignInButton';
import { GoogleConfirmModal } from './GoogleConfirmModal';
import {
  FilterSegmentedBar,
  ModalShell,
  WorkspaceEmptyState,
  WorkspaceSectionHeader,
} from './ui/WorkspacePrimitives';

type HubTab = 'drive' | 'docs' | 'gmail';
type DriveMimeFilter = 'all' | 'docs' | 'sheets' | 'pdf' | 'docx';

type ConfirmState =
  | { kind: 'trash-drive'; file: DriveFileItem }
  | { kind: 'trash-gmail'; message: GmailMessageSummary }
  | { kind: 'create-doc'; title: string }
  | { kind: 'send-email'; to: string; cc: string; subject: string; body: string }
  | { kind: 'upload-drive'; file: File }
  | null;

export function GoogleWorkspacePage() {
  const {
    googleUser,
    accessToken,
    isChecking,
    isConnected,
    isSigningIn,
    authNotice,
    connect,
    disconnect,
    handleApiError,
  } = useGoogleWorkspace();

  const [tab, setTab] = useState<HubTab>('drive');
  const [confirmState, setConfirmState] = useState<ConfirmState>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Drive state
  const [driveQuery, setDriveQuery] = useState('');
  const [driveFilter, setDriveFilter] = useState<DriveMimeFilter>('all');
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveError, setDriveError] = useState('');

  // Docs state
  const [docsList, setDocsList] = useState<DriveFileItem[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [docsError, setDocsError] = useState('');
  const [selectedDoc, setSelectedDoc] = useState<LoadedGoogleDoc | null>(null);
  const [loadingDocBody, setLoadingDocBody] = useState(false);
  const [newDocModalOpen, setNewDocModalOpen] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState('');

  // Gmail state
  const [gmailQuery, setGmailQuery] = useState('');
  const [gmailMessages, setGmailMessages] = useState<GmailMessageSummary[]>([]);
  const [gmailLoading, setGmailLoading] = useState(false);
  const [gmailError, setGmailError] = useState('');
  const [selectedMessage, setSelectedMessage] = useState<GmailMessageSummary | null>(null);
  const [loadingMessageBody, setLoadingMessageBody] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeCc, setComposeCc] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [savingDraft, setSavingDraft] = useState(false);

  const loadDrive = useCallback(async (token: string, query: string, filter: DriveMimeFilter) => {
    setDriveLoading(true);
    setDriveError('');
    try {
      const files = await listDriveFiles(token, { query, mimeFilter: filter, pageSize: 30 });
      setDriveFiles(files);
    } catch (err) {
      setDriveError(handleApiError(err));
      setDriveFiles([]);
    } finally {
      setDriveLoading(false);
    }
  }, [handleApiError]);

  const loadDocs = useCallback(async (token: string) => {
    setDocsLoading(true);
    setDocsError('');
    try {
      const files = await listDriveFiles(token, { mimeFilter: 'docs', pageSize: 30 });
      setDocsList(files);
    } catch (err) {
      setDocsError(handleApiError(err));
      setDocsList([]);
    } finally {
      setDocsLoading(false);
    }
  }, [handleApiError]);

  const loadGmail = useCallback(async (token: string, query: string) => {
    setGmailLoading(true);
    setGmailError('');
    try {
      const messages = await listGmailMessages(token, { query, maxResults: 20 });
      setGmailMessages(messages);
    } catch (err) {
      setGmailError(handleApiError(err));
      setGmailMessages([]);
    } finally {
      setGmailLoading(false);
    }
  }, [handleApiError]);

  useEffect(() => {
    if (!accessToken) return;
    if (tab === 'drive') {
      const timer = window.setTimeout(() => void loadDrive(accessToken, driveQuery, driveFilter), 200);
      return () => window.clearTimeout(timer);
    }
    if (tab === 'docs') {
      void loadDocs(accessToken);
    }
    if (tab === 'gmail') {
      const timer = window.setTimeout(() => void loadGmail(accessToken, gmailQuery), 200);
      return () => window.clearTimeout(timer);
    }
  }, [accessToken, tab, driveQuery, driveFilter, gmailQuery, loadDrive, loadDocs, loadGmail]);

  const openDocPreview = async (file: DriveFileItem) => {
    if (!accessToken) return;
    setLoadingDocBody(true);
    setDocsError('');
    try {
      const doc = await getGoogleDoc(accessToken, file.id);
      setSelectedDoc(doc);
    } catch (err) {
      setDocsError(handleApiError(err));
    } finally {
      setLoadingDocBody(false);
    }
  };

  const openMessage = async (msg: GmailMessageSummary) => {
    if (!accessToken) return;
    setSelectedMessage(msg);
    setLoadingMessageBody(true);
    setGmailError('');
    try {
      const full = await getGmailMessageFull(accessToken, msg.id);
      setSelectedMessage(full);
    } catch (err) {
      setGmailError(handleApiError(err));
    } finally {
      setLoadingMessageBody(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!accessToken) return;
    if (!composeTo.trim() || !composeSubject.trim()) {
      toast.error('Please enter a recipient and subject before saving a draft.');
      return;
    }
    setSavingDraft(true);
    try {
      await createGmailDraft(accessToken, {
        to: composeTo.trim(),
        cc: composeCc.trim() || undefined,
        subject: composeSubject.trim(),
        body: composeBody,
      });
      setComposeOpen(false);
      setComposeTo('');
      setComposeCc('');
      setComposeSubject('');
      setComposeBody('');
      toast.success('Draft saved to your Gmail account.');
    } catch (err) {
      toast.error(handleApiError(err));
    } finally {
      setSavingDraft(false);
    }
  };

  const handleComposeSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!composeTo.trim() || !composeSubject.trim()) {
      toast.error('Please enter a recipient and subject.');
      return;
    }
    setConfirmState({
      kind: 'send-email',
      to: composeTo.trim(),
      cc: composeCc.trim(),
      subject: composeSubject.trim(),
      body: composeBody,
    });
  };

  const executeConfirmedAction = async () => {
    if (!confirmState || !accessToken) return;
    setConfirmBusy(true);
    try {
      if (confirmState.kind === 'trash-drive') {
        await trashDriveFile(accessToken, confirmState.file.id);
        setDriveFiles(prev => prev.filter(f => f.id !== confirmState.file.id));
        setDocsList(prev => prev.filter(f => f.id !== confirmState.file.id));
        toast.success(`Moved "${confirmState.file.name}" to Google Drive Trash.`);
      } else if (confirmState.kind === 'trash-gmail') {
        await trashGmailMessage(accessToken, confirmState.message.id);
        setGmailMessages(prev => prev.filter(m => m.id !== confirmState.message.id));
        if (selectedMessage?.id === confirmState.message.id) setSelectedMessage(null);
        toast.success('Moved email to Gmail Trash.');
      } else if (confirmState.kind === 'create-doc') {
        const doc = await createGoogleDocWithText(accessToken, confirmState.title);
        setNewDocModalOpen(false);
        setNewDocTitle('');
        setSelectedDoc(doc);
        await loadDocs(accessToken);
        toast.success(`Created Google Doc "${doc.title}".`);
      } else if (confirmState.kind === 'send-email') {
        await sendGmailMessage(accessToken, {
          to: confirmState.to,
          cc: confirmState.cc || undefined,
          subject: confirmState.subject,
          body: confirmState.body,
        });
        setComposeOpen(false);
        setComposeTo('');
        setComposeCc('');
        setComposeSubject('');
        setComposeBody('');
        toast.success(`Email sent to ${confirmState.to}.`);
        await loadGmail(accessToken, gmailQuery);
      } else if (confirmState.kind === 'upload-drive') {
        const uploaded = await uploadFileToDrive(accessToken, confirmState.file);
        setDriveFiles(prev => [uploaded, ...prev]);
        toast.success(`Uploaded "${uploaded.name}" to Google Drive.`);
      }
      setConfirmState(null);
    } catch (err) {
      toast.error(handleApiError(err));
    } finally {
      setConfirmBusy(false);
    }
  };

  if (isChecking) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          <span>Checking Google Workspace connection…</span>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <WorkspaceSectionHeader
        serifTitle
        title="Google Workspace"
        subtitle="Connect Google Drive, Google Docs, and Gmail to browse research files, preview and sync documents, and email collaborators or advisers."
        actions={
          isConnected ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-muted-foreground">
                {googleUser?.email || googleUser?.displayName || 'Google connected'}
              </span>
              <button
                type="button"
                onClick={() => void disconnect()}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                <span>Disconnect</span>
              </button>
            </div>
          ) : undefined
        }
      />

      {authNotice && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {authNotice}
        </div>
      )}

      {!isConnected ? (
        <section className="rounded-2xl border border-border bg-card p-8 sm:p-10">
          <div className="mx-auto max-w-xl space-y-6 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <Cloud className="size-6" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h2 className="font-serif text-2xl font-semibold text-foreground">
                Connect your Google account
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Sign in with Google to access your own files, documents, and messages directly inside Research Workspace. Access is kept only for your current browser session, and every email, upload, or delete asks for confirmation first.
              </p>
            </div>

            <div className="grid gap-3 text-left sm:grid-cols-3">
              <div className="rounded-xl border border-border bg-background/70 p-4">
                <FolderOpen className="size-4 text-primary" aria-hidden="true" />
                <h3 className="mt-2 text-sm font-semibold text-foreground">Google Drive</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Browse, attach, upload, and organize research files.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background/70 p-4">
                <FileText className="size-4 text-primary" aria-hidden="true" />
                <h3 className="mt-2 text-sm font-semibold text-foreground">Google Docs</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Preview, live-edit, sync private docs, and export releases.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background/70 p-4">
                <Mail className="size-4 text-primary" aria-hidden="true" />
                <h3 className="mt-2 text-sm font-semibold text-foreground">Gmail</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Read research threads, draft notes, and send updates.
                </p>
              </div>
            </div>

            <div className="flex justify-center pt-1">
              <GoogleSignInButton onClick={() => void connect()} loading={isSigningIn} />
            </div>
          </div>
        </section>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <FilterSegmentedBar<HubTab>
              label="Google Workspace service"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'drive', label: 'Google Drive' },
                { value: 'docs', label: 'Google Docs' },
                { value: 'gmail', label: 'Gmail' },
              ]}
            />

            {tab === 'drive' && (
              <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
                <Upload className="size-4" aria-hidden="true" />
                <span>Upload to Drive</span>
                <input
                  type="file"
                  className="sr-only"
                  onChange={e => {
                    const picked = e.currentTarget.files?.[0];
                    e.currentTarget.value = '';
                    if (picked) setConfirmState({ kind: 'upload-drive', file: picked });
                  }}
                />
              </label>
            )}

            {tab === 'docs' && (
              <button
                type="button"
                onClick={() => setNewDocModalOpen(true)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <FilePlus2 className="size-4" aria-hidden="true" />
                <span>New Google Doc</span>
              </button>
            )}

            {tab === 'gmail' && (
              <button
                type="button"
                onClick={() => setComposeOpen(true)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <Send className="size-4" aria-hidden="true" />
                <span>Compose email</span>
              </button>
            )}
          </div>

          {/* ── Google Drive Tab ─────────────────────────────────────── */}
          {tab === 'drive' && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative min-w-60 flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <input
                    type="search"
                    value={driveQuery}
                    onChange={e => setDriveQuery(e.target.value)}
                    placeholder="Search Drive files…"
                    aria-label="Search Drive files"
                    className="min-h-10 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <select
                  aria-label="Filter Drive file type"
                  value={driveFilter}
                  onChange={e => setDriveFilter(e.target.value as DriveMimeFilter)}
                  className="min-h-10 rounded-lg border border-input bg-card px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="all">All files</option>
                  <option value="docs">Google Docs</option>
                  <option value="sheets">Google Sheets</option>
                  <option value="pdf">PDFs</option>
                  <option value="docx">DOCX</option>
                </select>
                <button
                  type="button"
                  onClick={() => accessToken && void loadDrive(accessToken, driveQuery, driveFilter)}
                  disabled={driveLoading}
                  aria-label="Refresh Drive files"
                  className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
                >
                  <RefreshCw className={`size-4 ${driveLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                </button>
              </div>

              {driveError && (
                <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                  {driveError}
                </p>
              )}

              {driveLoading ? (
                <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-8 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  <span>Loading your Google Drive files…</span>
                </div>
              ) : driveFiles.length === 0 ? (
                <WorkspaceEmptyState
                  icon={<FolderOpen className="size-5" aria-hidden="true" />}
                  title="No files found"
                  description={driveQuery ? `No Google Drive files matched "${driveQuery}".` : 'Your Google Drive returned no files for this filter.'}
                />
              ) : (
                <div className="overflow-hidden rounded-xl border border-border bg-card">
                  <ul className="divide-y divide-border">
                    {driveFiles.map(file => (
                      <li key={file.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <FileText className="size-4 shrink-0 text-primary" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">{file.name}</p>
                            <p className="text-xs text-muted-foreground tabular-nums">
                              {formatDriveMimeLabel(file.mimeType)}
                              {file.modifiedTime ? ` · Modified ${new Date(file.modifiedTime).toLocaleDateString()}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {file.webViewLink && (
                            <a
                              href={file.webViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                            >
                              <ExternalLink className="size-3.5" aria-hidden="true" />
                              <span>Open</span>
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => setConfirmState({ kind: 'trash-drive', file })}
                            aria-label={`Move ${file.name} to Trash`}
                            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* ── Google Docs Tab ──────────────────────────────────────── */}
          {tab === 'docs' && (
            <section className="grid gap-4 lg:grid-cols-[minmax(0,320px)_1fr]">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-foreground">Your Google Docs</h2>
                  <button
                    type="button"
                    onClick={() => accessToken && void loadDocs(accessToken)}
                    disabled={docsLoading}
                    aria-label="Refresh Google Docs"
                    className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
                  >
                    <RefreshCw className={`size-3.5 ${docsLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                  </button>
                </div>

                {docsError && (
                  <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    {docsError}
                  </p>
                )}

                {docsLoading ? (
                  <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    <span>Loading documents…</span>
                  </div>
                ) : docsList.length === 0 ? (
                  <WorkspaceEmptyState
                    icon={<FileText className="size-5" aria-hidden="true" />}
                    title="No Google Docs yet"
                    description="Create a new Google Doc or sign in to an account that has documents."
                  />
                ) : (
                  <ul className="max-h-[60dvh] divide-y divide-border overflow-y-auto rounded-xl border border-border bg-card">
                    {docsList.map(doc => {
                      const active = selectedDoc?.documentId === doc.id;
                      return (
                        <li key={doc.id}>
                          <button
                            type="button"
                            onClick={() => void openDocPreview(doc)}
                            className={`flex w-full items-start gap-2.5 px-3.5 py-3 text-left transition-colors ${
                              active ? 'bg-accent text-accent-foreground' : 'hover:bg-muted'
                            }`}
                          >
                            <FileText className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium">{doc.name}</p>
                              {doc.modifiedTime && (
                                <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                                  Updated {new Date(doc.modifiedTime).toLocaleDateString()}
                                </p>
                              )}
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="min-w-0 rounded-xl border border-border bg-card p-6">
                {loadingDocBody ? (
                  <div className="flex min-h-60 items-center justify-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    <span>Reading Google Doc…</span>
                  </div>
                ) : selectedDoc ? (
                  <article className="space-y-4">
                    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-muted-foreground">Google Doc preview</p>
                        <h3 className="mt-1 font-serif text-2xl font-semibold text-foreground">{selectedDoc.title}</h3>
                      </div>
                      <a
                        href={selectedDoc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-foreground hover:bg-muted"
                      >
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                        <span>Open in Docs</span>
                      </a>
                    </header>
                    {selectedDoc.text ? (
                      <div className="max-h-[55dvh] space-y-3 overflow-y-auto whitespace-pre-wrap pr-1 font-serif text-[15px] leading-[1.8] text-foreground">
                        {selectedDoc.text}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">This document has no text content yet.</p>
                    )}
                  </article>
                ) : (
                  <div className="flex min-h-60 flex-col items-center justify-center gap-2 text-center text-muted-foreground">
                    <FileText className="size-6" aria-hidden="true" />
                    <p className="text-sm">Select a Google Doc on the left to inspect its live content.</p>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* ── Gmail Tab ────────────────────────────────────────────── */}
          {tab === 'gmail' && (
            <section className="grid gap-4 lg:grid-cols-[minmax(0,340px)_1fr]">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <input
                      type="search"
                      value={gmailQuery}
                      onChange={e => setGmailQuery(e.target.value)}
                      placeholder="Search Gmail inbox…"
                      aria-label="Search Gmail inbox"
                      className="min-h-10 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => accessToken && void loadGmail(accessToken, gmailQuery)}
                    disabled={gmailLoading}
                    aria-label="Refresh Gmail messages"
                    className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
                  >
                    <RefreshCw className={`size-4 ${gmailLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                  </button>
                </div>

                {gmailError && (
                  <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    {gmailError}
                  </p>
                )}

                {gmailLoading ? (
                  <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    <span>Loading inbox messages…</span>
                  </div>
                ) : gmailMessages.length === 0 ? (
                  <WorkspaceEmptyState
                    icon={<Mail className="size-5" aria-hidden="true" />}
                    title="No messages found"
                    description={gmailQuery ? `No Gmail messages matched "${gmailQuery}".` : 'Your Gmail inbox is empty.'}
                  />
                ) : (
                  <ul className="max-h-[60dvh] divide-y divide-border overflow-y-auto rounded-xl border border-border bg-card">
                    {gmailMessages.map(msg => {
                      const active = selectedMessage?.id === msg.id;
                      return (
                        <li key={msg.id}>
                          <button
                            type="button"
                            onClick={() => void openMessage(msg)}
                            className={`block w-full px-3.5 py-3 text-left transition-colors ${
                              active ? 'bg-accent text-accent-foreground' : 'hover:bg-muted'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className={`truncate text-xs ${msg.unread ? 'font-bold text-foreground' : 'text-muted-foreground'}`}>
                                {msg.from}
                              </p>
                            </div>
                            <p className={`mt-0.5 truncate text-sm ${msg.unread ? 'font-semibold text-foreground' : 'font-medium text-foreground'}`}>
                              {msg.subject}
                            </p>
                            <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{msg.snippet}</p>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="min-w-0 rounded-xl border border-border bg-card p-6">
                {loadingMessageBody ? (
                  <div className="flex min-h-60 items-center justify-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    <span>Loading message…</span>
                  </div>
                ) : selectedMessage ? (
                  <article className="space-y-4">
                    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                      <div className="min-w-0 space-y-1">
                        <h3 className="font-serif text-xl font-semibold text-foreground">{selectedMessage.subject}</h3>
                        <p className="text-xs text-muted-foreground">From: {selectedMessage.from}</p>
                        {selectedMessage.date && (
                          <p className="text-xs text-muted-foreground tabular-nums">{selectedMessage.date}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setConfirmState({ kind: 'trash-gmail', message: selectedMessage })}
                        className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                        <span>Move to Trash</span>
                      </button>
                    </header>
                    <div className="max-h-[55dvh] overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                      {selectedMessage.bodyText || selectedMessage.snippet || 'This message has no readable plain-text content.'}
                    </div>
                  </article>
                ) : (
                  <div className="flex min-h-60 flex-col items-center justify-center gap-2 text-center text-muted-foreground">
                    <Mail className="size-6" aria-hidden="true" />
                    <p className="text-sm">Select an email thread on the left to read it here.</p>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Create New Google Doc Modal */}
      {newDocModalOpen && (
        <ModalShell
          title="New Google Doc"
          subtitle="Creates a blank Google Doc in your connected Drive account."
          onClose={() => setNewDocModalOpen(false)}
          maxWidthClass="max-w-md"
          footer={
            <div className="flex w-full justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewDocModalOpen(false)}
                className="min-h-10 rounded-lg px-4 text-sm text-muted-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!newDocTitle.trim()}
                onClick={() => setConfirmState({ kind: 'create-doc', title: newDocTitle.trim() })}
                className="min-h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                Continue
              </button>
            </div>
          }
        >
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-foreground">Document title</span>
            <input
              type="text"
              autoFocus
              value={newDocTitle}
              onChange={e => setNewDocTitle(e.target.value)}
              placeholder="e.g., Chapter 2 Notes"
              className="min-h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
        </ModalShell>
      )}

      {/* Compose Gmail Modal */}
      {composeOpen && (
        <ModalShell
          title="Compose email"
          subtitle="Send an update from your connected Gmail account or save it as a draft."
          onClose={() => setComposeOpen(false)}
          maxWidthClass="max-w-lg"
          footer={
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={savingDraft}
                onClick={() => void handleSaveDraft()}
                className="min-h-10 rounded-lg border border-border px-3.5 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
              >
                {savingDraft ? 'Saving draft…' : 'Save as draft'}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setComposeOpen(false)}
                  className="min-h-10 rounded-lg px-4 text-sm text-muted-foreground hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="gmail-compose-form"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  <Send className="size-3.5" aria-hidden="true" />
                  <span>Review &amp; send</span>
                </button>
              </div>
            </div>
          }
        >
          <form id="gmail-compose-form" onSubmit={handleComposeSubmit} className="space-y-3">
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-foreground">To</span>
              <input
                type="email"
                required
                value={composeTo}
                onChange={e => setComposeTo(e.target.value)}
                placeholder="adviser@university.edu"
                className="min-h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-foreground">Cc (optional)</span>
              <input
                type="text"
                value={composeCc}
                onChange={e => setComposeCc(e.target.value)}
                placeholder="teammate@university.edu"
                className="min-h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-foreground">Subject</span>
              <input
                type="text"
                required
                value={composeSubject}
                onChange={e => setComposeSubject(e.target.value)}
                placeholder="Research draft ready for review"
                className="min-h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-foreground">Message</span>
              <textarea
                rows={6}
                value={composeBody}
                onChange={e => setComposeBody(e.target.value)}
                placeholder="Write your update…"
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </label>
          </form>
        </ModalShell>
      )}

      {/* Explicit Confirmation Modal for all mutating/destructive Google actions */}
      <GoogleConfirmModal
        open={confirmState !== null}
        busy={confirmBusy}
        destructive={confirmState?.kind === 'trash-drive' || confirmState?.kind === 'trash-gmail'}
        title={
          confirmState?.kind === 'trash-drive'
            ? 'Move file to Google Drive Trash?'
            : confirmState?.kind === 'trash-gmail'
              ? 'Move email to Gmail Trash?'
              : confirmState?.kind === 'create-doc'
                ? 'Create new Google Doc?'
                : confirmState?.kind === 'send-email'
                  ? 'Send this email via Gmail?'
                  : 'Upload file to Google Drive?'
        }
        confirmLabel={
          confirmState?.kind === 'trash-drive' || confirmState?.kind === 'trash-gmail'
            ? 'Move to Trash'
            : confirmState?.kind === 'create-doc'
              ? 'Create Doc'
              : confirmState?.kind === 'send-email'
                ? 'Send email'
                : 'Upload file'
        }
        onCancel={() => { if (!confirmBusy) setConfirmState(null); }}
        onConfirm={executeConfirmedAction}
      >
        {confirmState?.kind === 'trash-drive' && (
          <p className="text-muted-foreground">
            <strong className="text-foreground">{confirmState.file.name}</strong> will be moved to Trash in your Google Drive account. You can restore it later from Google Drive Trash.
          </p>
        )}
        {confirmState?.kind === 'trash-gmail' && (
          <p className="text-muted-foreground">
            The email <strong className="text-foreground">{confirmState.message.subject}</strong> from <strong className="text-foreground">{confirmState.message.from}</strong> will be moved to Trash in Gmail.
          </p>
        )}
        {confirmState?.kind === 'create-doc' && (
          <p className="text-muted-foreground">
            A new Google Doc titled <strong className="text-foreground">{confirmState.title}</strong> will be created in your connected Google Drive.
          </p>
        )}
        {confirmState?.kind === 'upload-drive' && (
          <p className="text-muted-foreground">
            Upload <strong className="text-foreground">{confirmState.file.name}</strong> ({Math.max(1, Math.round(confirmState.file.size / 1024))} KB) to your connected Google Drive?
          </p>
        )}
        {confirmState?.kind === 'send-email' && (
          <div className="space-y-2 text-xs text-muted-foreground">
            <p><strong className="text-foreground">To:</strong> {confirmState.to}</p>
            {confirmState.cc && <p><strong className="text-foreground">Cc:</strong> {confirmState.cc}</p>}
            <p><strong className="text-foreground">Subject:</strong> {confirmState.subject}</p>
            <p className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border bg-muted/40 p-3 text-foreground">
              {confirmState.body || '(Empty message body)'}
            </p>
          </div>
        )}
      </GoogleConfirmModal>
    </main>
  );
}
