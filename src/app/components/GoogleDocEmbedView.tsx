import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Eye, FilePenLine, Loader2, RefreshCw, Save } from 'lucide-react';
import { toast } from 'sonner';
import { useGoogleWorkspace } from '../context/GoogleWorkspaceContext';
import { getGoogleDoc, type LoadedGoogleDoc } from '../lib/googleWorkspaceApi';
import { getGoogleDocUrls } from '../lib/googleWorkspaceHelpers';
import { DocumentCanvasShell, DocumentPaperSheet, docToolbarButton } from './DocumentCanvasShell';
import { GoogleSignInButton } from './GoogleSignInButton';
import { GoogleConfirmModal } from './GoogleConfirmModal';
import { FilterSegmentedBar } from './ui/WorkspacePrimitives';

type DocViewMode = 'preview' | 'edit' | 'reader';

interface GoogleDocEmbedViewProps {
  url: string;
  title: string;
  subtitle: string;
  changeNote?: string;
  leading?: React.ReactNode;
  extraActions?: React.ReactNode;
  banner?: React.ReactNode;
  onSyncSnapshot?: (doc: LoadedGoogleDoc) => Promise<void>;
}

export function GoogleDocEmbedView({
  url,
  title,
  subtitle,
  changeNote,
  leading,
  extraActions,
  banner,
  onSyncSnapshot,
}: GoogleDocEmbedViewProps) {
  const urls = getGoogleDocUrls(url);
  const { accessToken, isConnected, isSigningIn, connect, handleApiError } = useGoogleWorkspace();
  const [zoom, setZoom] = useState('fit');
  const [mode, setMode] = useState<DocViewMode>('preview');
  const [loadedDoc, setLoadedDoc] = useState<LoadedGoogleDoc | null>(null);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [docError, setDocError] = useState('');
  const [confirmSyncOpen, setConfirmSyncOpen] = useState(false);
  const [syncingSnapshot, setSyncingSnapshot] = useState(false);

  const fetchDoc = useCallback(async (token: string, docId: string) => {
    setLoadingDoc(true);
    setDocError('');
    try {
      const doc = await getGoogleDoc(token, docId);
      setLoadedDoc(doc);
    } catch (err) {
      setDocError(handleApiError(err));
    } finally {
      setLoadingDoc(false);
    }
  }, [handleApiError]);

  useEffect(() => {
    if (mode !== 'reader' || !urls || !accessToken) return;
    void fetchDoc(accessToken, urls.docId);
  }, [mode, urls?.docId, accessToken, fetchDoc]);

  const handleConfirmSync = async () => {
    if (!loadedDoc || !onSyncSnapshot) return;
    setSyncingSnapshot(true);
    try {
      await onSyncSnapshot(loadedDoc);
      setConfirmSyncOpen(false);
      toast.success('Synced Google Doc snapshot into chapter history.');
    } catch {
      toast.error('Could not save synced Google Doc snapshot.');
    } finally {
      setSyncingSnapshot(false);
    }
  };

  if (!urls) return null;

  const iframeSrc = mode === 'edit' ? urls.editEmbedUrl : urls.previewUrl;

  return (
    <DocumentCanvasShell
      kind="LINK"
      subtitle={subtitle}
      zoom={zoom}
      onZoomChange={setZoom}
      leading={leading}
      banner={
        <div className="space-y-2">
          {banner}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-card px-3 py-1.5 sm:px-4">
            <FilterSegmentedBar<DocViewMode>
              label="Google Docs view mode"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'preview', label: 'Preview' },
                { value: 'edit', label: 'Live edit' },
                { value: 'reader', label: 'Native sync' },
              ]}
            />
            <div className="flex flex-wrap items-center gap-2">
              {mode === 'reader' && isConnected && (
                <button
                  type="button"
                  disabled={loadingDoc}
                  onClick={() => accessToken && void fetchDoc(accessToken, urls.docId)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
                >
                  <RefreshCw className={`size-3.5 ${loadingDoc ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>Refresh</span>
                </button>
              )}
              {mode === 'reader' && loadedDoc && onSyncSnapshot && (
                <button
                  type="button"
                  onClick={() => setConfirmSyncOpen(true)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  <Save className="size-3.5" aria-hidden="true" />
                  <span>Save snapshot</span>
                </button>
              )}
            </div>
          </div>
        </div>
      }
      ariaLabel={`Google Doc, ${title}`}
      status={
        <span className="inline-flex items-center gap-1.5 truncate">
          {mode === 'edit' ? (
            <FilePenLine className="size-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <Eye className="size-3.5 shrink-0" aria-hidden="true" />
          )}
          <span className="truncate">
            {mode === 'preview'
              ? 'Google Docs preview'
              : mode === 'edit'
                ? 'Live Google Docs editor'
                : 'Synced native text'}
          </span>
        </span>
      }
      actions={
        <>
          {extraActions}
          <a
            href={urls.openUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={docToolbarButton}
          >
            <ExternalLink className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Open in Google Docs</span>
          </a>
        </>
      }
    >
      {mode === 'reader' ? (
        <div className="px-3 py-6 sm:px-6 sm:py-8">
          <DocumentPaperSheet zoom={zoom} className="min-h-[65dvh] px-6 py-10 sm:px-14 sm:py-12">
            {!isConnected ? (
              <div className="flex min-h-[45dvh] flex-col items-center justify-center gap-4 text-center">
                <h2 className="font-serif text-2xl font-semibold text-foreground">
                  Connect Google Docs for native sync
                </h2>
                <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                  Sign in with Google to load private documents directly inside Research Workspace, compare synced versions, and save chapter snapshots.
                </p>
                <GoogleSignInButton onClick={() => void connect()} loading={isSigningIn} />
              </div>
            ) : loadingDoc ? (
              <div className="flex min-h-[45dvh] items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Loading document from Google Docs…</span>
              </div>
            ) : docError ? (
              <div className="space-y-3 rounded-lg border border-destructive/30 bg-destructive/10 p-5 text-sm text-destructive">
                <p role="alert">{docError}</p>
                <button
                  type="button"
                  onClick={() => accessToken && void fetchDoc(accessToken, urls.docId)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-destructive/40 px-3 text-xs font-semibold hover:bg-destructive/10"
                >
                  <RefreshCw className="size-3.5" aria-hidden="true" /> Try again
                </button>
              </div>
            ) : loadedDoc ? (
              <article className="space-y-4">
                <header className="border-b border-border pb-4">
                  <p className="text-xs font-medium text-muted-foreground">
                    Live synced from Google Docs
                  </p>
                  <h2 className="mt-1 font-serif text-2xl font-semibold text-foreground">
                    {loadedDoc.title}
                  </h2>
                </header>
                {loadedDoc.text ? (
                  <div className="space-y-4 font-serif text-[15px] leading-[1.85] text-foreground">
                    {loadedDoc.text
                      .split(/\n{2,}/)
                      .map(block => block.trim())
                      .filter(Boolean)
                      .map((block, index) => {
                        if (block.startsWith('## ')) {
                          return (
                            <h3 key={index} className="pt-3 font-serif text-xl font-semibold text-foreground">
                              {block.slice(3)}
                            </h3>
                          );
                        }
                        if (block.startsWith('# ')) {
                          return (
                            <h2 key={index} className="pt-4 font-serif text-2xl font-semibold text-foreground">
                              {block.slice(2)}
                            </h2>
                          );
                        }
                        return (
                          <p key={index} className="whitespace-pre-wrap">
                            {block}
                          </p>
                        );
                      })}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">This Google Doc is currently empty.</p>
                )}
              </article>
            ) : null}
          </DocumentPaperSheet>
        </div>
      ) : (
        <div className="flex h-full min-h-[70dvh] flex-col gap-2 px-3 py-3 sm:px-4">
          {changeNote && (
            <p className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">Version note:</span> {changeNote}
            </p>
          )}
          <div className="relative min-h-[65dvh] flex-1 overflow-hidden rounded-lg border border-border bg-[#ffffff] shadow-xs">
            <iframe
              key={iframeSrc}
              src={iframeSrc}
              title={`${title} — Google Docs ${mode}`}
              className="h-full min-h-[65dvh] w-full border-0 bg-[#ffffff]"
              allow="clipboard-read; clipboard-write"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
          <p className="px-1 text-xs text-muted-foreground">
            Private documents require your browser to allow Google cookies in embedded frames. If you see a sign-in wall, switch to <strong className="text-foreground">Native sync</strong> or click <strong className="text-foreground">Open in Google Docs</strong>.
          </p>
        </div>
      )}

      <GoogleConfirmModal
        open={confirmSyncOpen}
        title="Save Google Doc snapshot?"
        subtitle="This adds a new version in your chapter history without changing the original Google Doc."
        confirmLabel="Save snapshot"
        busy={syncingSnapshot}
        onCancel={() => setConfirmSyncOpen(false)}
        onConfirm={handleConfirmSync}
      >
        <p className="text-muted-foreground">
          A draft copy of <strong className="text-foreground">{loadedDoc?.title || title}</strong> will be saved to this chapter so you can use <strong className="text-foreground">Version Compare</strong>, <strong className="text-foreground">Ask AI</strong>, and <strong className="text-foreground">Releases &amp; Manuscript</strong>.
        </p>
      </GoogleConfirmModal>
    </DocumentCanvasShell>
  );
}
