import React, { useState, useRef, useEffect } from 'react';
import { Link, useParams, useNavigate, useSearchParams } from 'react-router';
import {
  ArrowLeft, ChevronRight, ChevronLeft, ExternalLink, Eye, MessageSquare, MessageSquareText,
  CheckCircle2, Pencil, Plus, FileText, FilePenLine, Link2, PanelLeft, PanelRight, Download, ListPlus, Layers,
  MoreHorizontal, RefreshCw, Upload, Printer,
} from 'lucide-react';
import { toast } from 'sonner';
import { useProjects } from '../context/ProjectsContext';
import { UNIFIED_MANUSCRIPT_SECTION_ID, PaperSection, PaperVersion, paperVersionLabel } from '../data/paper';
import { useLibraryItems, usePaperComments, usePaperSections, useResources, useTasks } from '../context/AppStore';
import { useCurrentUser } from '../context/CurrentUser';
import type { CommentThread, CommentReply } from '../data/comments';
import { getDriveConfig, getFile, recordActivity, safeWebUrl, uploadFile } from '../utils/api';
import { extractDocumentFromBlob } from '../utils/documentExtractor';
import { exportGoogleDocSnapshot, parseGoogleDocUrl, requestGoogleDriveReadToken } from '../utils/googleDocs';
import { UnifiedFileViewer, readerControl } from './PaperFilePreview';
import { DocumentCanvasShell, DocumentPaperSheet, docToolbarButton } from './DocumentCanvasShell';
import { WorkspaceSelect } from './ui/WorkspacePrimitives';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { AddVersionModal } from './AddVersionModal';
import { MentionComposer, PaperTaskDialog, type PaperTaskDraft } from './PaperTeamActions';
import type { ProjectMember } from '../data/projects';
import type { Task } from '../data/tasks';
import { addPaperTask } from '../utils/paperTasks';
import { AskPaperAI, WorkspaceDraft, type PaperSelection } from './DraftTools';
import { highlightQuote } from '../utils/paperAnchors';
import { useProjectRoster } from './ProjectInvitations';
import { useAuth } from '../context/AuthContext';

// ─── section navigator ───────────────────────────────────────────────────────

function SectionNav({
  sections,
  currentId,
  projectId,
  onNavigate,
}: {
  sections: PaperSection[];
  currentId: string;
  projectId: number;
  onNavigate: () => void;
}) {
  const navigate = useNavigate();
  const filledCount = sections.filter(s => s.versions.length > 0).length;
  const baseline = sections.find(s => s.id === 'imported-research');
  const chapters = sections.filter(s => s.id !== 'imported-research');

  const renderItem = (s: PaperSection) => {
    const isCurrent = s.id === currentId;
    const filled = s.versions.length > 0;
    return (
      <button
        key={s.id}
        type="button"
        onClick={() => {
          navigate(`/project/${projectId}/paper/${s.id}`);
          onNavigate();
        }}
        aria-current={isCurrent ? 'page' : undefined}
        className={`flex min-h-9 w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
          isCurrent
            ? 'bg-accent font-semibold text-accent-foreground'
            : filled
              ? 'font-medium text-foreground hover:bg-muted/70'
              : 'font-normal text-muted-foreground hover:bg-muted/50 hover:text-foreground'
        }`}
      >
        <span className="min-w-0 flex-1 leading-snug">{s.title}</span>
        {filled && (
          <span
            className={`shrink-0 text-xs tabular-nums ${
              isCurrent ? 'text-accent-foreground/80' : 'text-muted-foreground'
            }`}
          >
            v{s.versions[0].versionNumber}
          </span>
        )}
      </button>
    );
  };

  return (
    <nav className="flex h-full flex-col" aria-label="Paper sections">
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-border px-3.5">
        <h2 className="text-xs font-semibold tracking-tight text-foreground">Outline</h2>
        <span className="text-xs tabular-nums text-muted-foreground">
          {filledCount}/{sections.length}
        </span>
      </div>
      <div className="flex-1 overflow-y-auto px-2 py-2.5">
        {baseline && (
          <div className="mb-3 border-b border-border/70 pb-3">
            <p className="px-2.5 pb-1.5 text-xs font-medium text-muted-foreground">Source baseline</p>
            {renderItem(baseline)}
          </div>
        )}
        <div className="space-y-0.5">
          {baseline && (
            <p className="px-2.5 pb-1 text-xs font-medium text-muted-foreground">Chapters</p>
          )}
          {chapters.map(renderItem)}
        </div>
      </div>
      <div className="shrink-0 border-t border-border p-2">
        <Link
          to={`/project/${projectId}?tab=paper&view=manuscript`}
          className="flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Layers className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span className="truncate">Unified Manuscript</span>
        </Link>
      </div>
    </nav>
  );
}

// ─── comment thread ──────────────────────────────────────────────────────────

function CommentCard({
  thread,
  isActive,
  onSelect,
  onResolve,
  onAddReply,
  members,
  onMakeTask,
  taskUrl,
  onShowAnchor,
}: {
  thread: CommentThread;
  isActive: boolean;
  onSelect: () => void;
  onResolve: (id: string) => void;
  onAddReply: (id: string, text: string) => Promise<void>;
  members: ProjectMember[];
  onMakeTask: () => void;
  taskUrl?: string;
  onShowAnchor: () => void;
}) {
  const [replyOpen, setReplyOpen] = useState(false);

  return (
    <div
      onClick={onSelect}
      className={`cursor-pointer rounded-xl border transition-colors ${
        isActive
          ? 'border-primary/50 bg-card shadow-xs'
          : thread.resolved
            ? 'border-border/60 bg-muted/30 opacity-70 hover:opacity-95'
            : 'border-border bg-card hover:border-border/90 hover:bg-muted/20'
      }`}
    >
      <div className="p-3">
        {/* Quote */}
        {thread.quote && (
          <p className="mb-2.5 line-clamp-2 rounded-md border border-amber-500/25 bg-amber-500/10 px-2.5 py-1.5 text-xs italic leading-relaxed text-amber-900 dark:text-amber-200">
            “{thread.quote}”
          </p>
        )}

        {/* Author row */}
        <div className="mb-1.5 flex items-center gap-2">
          <div className="flex size-6 flex-none items-center justify-center rounded-full border border-border bg-muted text-xs font-semibold text-foreground">
            {thread.initials}
          </div>
          <div className="min-w-0 flex-1">
            <span className="truncate text-xs font-semibold text-foreground">
              {thread.author.split(' ')[0]}
            </span>
          </div>
          <div className="flex flex-none items-center gap-1">
            {thread.resolved ? (
              <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" aria-label="Resolved" />
            ) : (
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  onResolve(thread.id);
                }}
                className="rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-emerald-600 dark:hover:text-emerald-400"
                title="Mark resolved"
                aria-label="Mark comment resolved"
              >
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <p className="whitespace-pre-wrap wrap-anywhere text-xs leading-relaxed text-foreground">
          {thread.text}
        </p>
        <p className="mt-1.5 text-xs tabular-nums text-muted-foreground">{thread.timestamp}</p>

        {/* Replies */}
        {thread.replies.length > 0 && (
          <div className="mt-2.5 space-y-2.5 border-t border-border pt-2.5">
            {thread.replies.map(reply => (
              <div key={reply.id} className="flex items-start gap-2">
                <div className="mt-0.5 flex size-6 flex-none items-center justify-center rounded-full border border-border bg-muted text-xs font-semibold text-foreground">
                  {reply.initials}
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-semibold text-foreground">
                    {reply.author.split(' ')[0]}
                  </span>
                  <p className="mt-0.5 whitespace-pre-wrap wrap-anywhere text-xs leading-relaxed text-foreground">
                    {reply.text}
                  </p>
                  <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">{reply.timestamp}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Thread actions */}
        <div className="mt-2.5 flex flex-wrap gap-1 border-t border-border pt-1.5">
          {thread.anchor && (
            <button
              type="button"
              className={readerControl}
              onClick={e => {
                e.stopPropagation();
                onShowAnchor();
              }}
            >
              Show passage
            </button>
          )}
          {!thread.resolved && !replyOpen && (
            <button
              type="button"
              className={readerControl}
              onClick={e => {
                e.stopPropagation();
                setReplyOpen(true);
              }}
            >
              Reply
            </button>
          )}
          {taskUrl ? (
            <Link to={taskUrl} className={readerControl}>
              View task
            </Link>
          ) : (
            <button
              type="button"
              className={readerControl}
              onClick={e => {
                e.stopPropagation();
                onMakeTask();
              }}
            >
              <ListPlus className="size-3.5" aria-hidden="true" /> Create task
            </button>
          )}
        </div>
      </div>

      {/* Reply form */}
      {replyOpen && !thread.resolved && (
        <div className="border-t border-border px-3 pb-3 pt-2.5" onClick={e => e.stopPropagation()}>
          <MentionComposer
            label="Write a reply"
            submitLabel="Send reply"
            members={members}
            onSubmit={text => onAddReply(thread.id, text)}
            onCancel={() => setReplyOpen(false)}
          />
        </div>
      )}
    </div>
  );
}

// ─── comments panel ──────────────────────────────────────────────────────────

function CommentsPanel({
  threads,
  activeId,
  onSelect,
  onResolve,
  onAddReply,
  onAddComment,
  members,
  onMakeTask,
  taskUrl,
  inlineSelection,
  clearInline,
  onShowAnchor,
  isAdding,
  setIsAdding,
}: {
  threads: CommentThread[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onResolve: (id: string) => void;
  onAddReply: (threadId: string, text: string) => Promise<void>;
  onAddComment: (text: string, selection?: PaperSelection) => Promise<void>;
  members: ProjectMember[];
  onMakeTask: (thread: CommentThread) => void;
  taskUrl: (commentId: string) => string | undefined;
  inlineSelection?: PaperSelection;
  clearInline: () => void;
  onShowAnchor: (threadId: string) => void;
  isAdding: boolean;
  setIsAdding: React.Dispatch<React.SetStateAction<boolean>>;
}) {
  const activeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeId && activeRef.current) {
      activeRef.current.scrollIntoView({ block: 'nearest' });
    }
  }, [activeId, threads]);

  const open = threads.filter(t => !t.resolved);
  const resolved = threads.filter(t => t.resolved);

  return (
    <div className="flex h-full flex-col">
      {/* Add comment form */}
      {(isAdding || inlineSelection) && (
        <div className="flex-none border-b border-border bg-muted/40 px-3 py-3">
          {inlineSelection && (
            <blockquote className="mb-2 max-h-24 overflow-y-auto wrap-anywhere rounded-md border border-border bg-card px-2.5 py-1.5 text-xs italic text-foreground">
              “{inlineSelection.quote}”
            </blockquote>
          )}
          <MentionComposer
            label={inlineSelection ? 'Comment on this passage' : 'Comment on this section'}
            submitLabel="Post comment"
            members={members}
            onSubmit={async text => {
              await onAddComment(text, inlineSelection);
              setIsAdding(false);
              clearInline();
            }}
            onCancel={() => {
              setIsAdding(false);
              clearInline();
            }}
          />
        </div>
      )}

      {/* Thread list */}
      <div className="flex-1 space-y-2.5 overflow-y-auto px-3 py-3">
        {threads.length === 0 && !isAdding && !inlineSelection && (
          <div className="flex flex-col items-center justify-center px-3 py-14 text-center">
            <span className="mb-3 grid size-10 place-items-center rounded-lg border border-border bg-muted/60 text-muted-foreground">
              <MessageSquare className="size-4" aria-hidden="true" />
            </span>
            <p className="text-sm font-medium text-foreground">No comments yet</p>
            <p className="mt-1 max-w-[14rem] text-xs leading-relaxed text-muted-foreground">
              Select text in the document to anchor a comment, or add a general review note.
            </p>
            <button
              type="button"
              onClick={() => setIsAdding(true)}
              className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-input bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
            >
              <Plus className="size-3.5" aria-hidden="true" /> Add comment
            </button>
          </div>
        )}

        {open.map(t => (
          <div key={t.id} ref={t.id === activeId ? activeRef : undefined}>
            <CommentCard
              thread={t}
              isActive={t.id === activeId}
              onSelect={() => onSelect(t.id)}
              onResolve={onResolve}
              onAddReply={onAddReply}
              members={members}
              onMakeTask={() => onMakeTask(t)}
              taskUrl={taskUrl(t.id)}
              onShowAnchor={() => onShowAnchor(t.id)}
            />
          </div>
        ))}

        {resolved.length > 0 && (
          <>
            <p className="pt-2 text-xs font-medium text-muted-foreground">
              Resolved ({resolved.length})
            </p>
            {resolved.map(t => (
              <div key={t.id} ref={t.id === activeId ? activeRef : undefined}>
                <CommentCard
                  thread={t}
                  isActive={t.id === activeId}
                  onSelect={() => onSelect(t.id)}
                  onResolve={onResolve}
                  onAddReply={onAddReply}
                  members={members}
                  onMakeTask={() => onMakeTask(t)}
                  taskUrl={taskUrl(t.id)}
                  onShowAnchor={() => onShowAnchor(t.id)}
                />
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

// ─── external section card ───────────────────────────────────────────────────

function ExternalSectionView({
  version,
  leading,
  extraActions,
  banner,
  onSyncSnapshot,
}: {
  version: PaperVersion;
  leading?: React.ReactNode;
  extraActions?: React.ReactNode;
  banner?: React.ReactNode;
  onSyncSnapshot?: (file: File, fileType: 'DOCX' | 'PPTX' | 'PDF', sourceUrl: string) => Promise<void>;
}) {
  const [zoom, setZoom] = useState('fit');
  const [embedMode, setEmbedMode] = useState<'preview' | 'edit'>('preview');
  const [syncClientId, setSyncClientId] = useState<string | null | undefined>(undefined);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);
  const destination = safeWebUrl(version.url);
  const googleDoc = destination ? parseGoogleDocUrl(destination) : null;
  const host = destination ? new URL(destination).hostname : '';
  const label = googleDoc?.label
    ?? (host === 'docs.google.com' ? 'Google Docs'
      : host === 'overleaf.com' || host.endsWith('.overleaf.com') ? 'Overleaf'
      : host === 'notion.so' || host.endsWith('.notion.so') ? 'Notion' : 'Linked document');
  const ctaLabel = label.startsWith('Google ') ? `Open in ${label}` : 'Open original';

  useEffect(() => {
    if (!googleDoc || !onSyncSnapshot) return;
    const controller = new AbortController();
    void getDriveConfig(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setSyncClientId(data.syncClientId ?? data.config?.clientId ?? null);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setSyncClientId(null);
      });
    return () => controller.abort();
  }, [googleDoc?.id, onSyncSnapshot]);

  const handleSyncClick = async () => {
    if (!googleDoc || !destination || !onSyncSnapshot || syncing) return;
    setSyncMessage(null);
    if (!syncClientId) {
      setSyncMessage({
        tone: 'info',
        text: 'Google Drive sync isn’t configured on this workspace server yet (set RESEARCH_GOOGLE_CLIENT_ID). Keep using Preview or Live edit here, or download from Google Docs and click Upload version.',
      });
      return;
    }
    setSyncing(true);
    try {
      const token = await requestGoogleDriveReadToken(syncClientId);
      const { file, fileType } = await exportGoogleDocSnapshot(googleDoc, token, version.title);
      await onSyncSnapshot(file, fileType, destination);
    } catch (err) {
      setSyncMessage({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not sync a snapshot from Google Drive.',
      });
    } finally {
      setSyncing(false);
    }
  };

  if (googleDoc && destination) {
    const iframeSrc = embedMode === 'edit' ? googleDoc.editUrl : googleDoc.previewUrl;
    const combinedBanner = (banner || syncMessage) ? (
      <div className="space-y-1.5">
        {banner}
        {syncMessage && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <p role={syncMessage.tone === 'error' ? 'alert' : 'status'} className={syncMessage.tone === 'error' ? 'font-medium text-destructive' : 'text-muted-foreground'}>
              {syncMessage.text}
            </p>
            <button
              type="button"
              onClick={() => setSyncMessage(null)}
              className="shrink-0 rounded px-2 py-1 font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>
    ) : undefined;

    return (
      <DocumentCanvasShell
        kind="LINK"
        subtitle={paperVersionLabel(version)}
        zoom={zoom}
        onZoomChange={setZoom}
        leading={
          <>
            {leading}
            <div
              role="group"
              aria-label="Google Docs view mode"
              className="inline-flex items-center rounded-md border border-border bg-muted/60 p-0.5"
            >
              <button
                type="button"
                aria-pressed={embedMode === 'preview'}
                onClick={() => setEmbedMode('preview')}
                className={`inline-flex h-7 items-center gap-1 rounded px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                  embedMode === 'preview' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Eye className="size-3.5" aria-hidden="true" />
                <span>Preview</span>
              </button>
              <button
                type="button"
                aria-pressed={embedMode === 'edit'}
                onClick={() => setEmbedMode('edit')}
                className={`inline-flex h-7 items-center gap-1 rounded px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                  embedMode === 'edit' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Pencil className="size-3.5" aria-hidden="true" />
                <span>Live edit</span>
              </button>
            </div>
          </>
        }
        banner={combinedBanner}
        ariaLabel={`${googleDoc.label} embedded viewer, ${paperVersionLabel(version)}`}
        status={<span className="truncate">{host}</span>}
        actions={
          <>
            {extraActions}
            {onSyncSnapshot && (
              <button
                type="button"
                onClick={() => void handleSyncClick()}
                disabled={syncing}
                className={docToolbarButton}
                title={`Save a versioned ${googleDoc.exportExtension} snapshot into Research Workspace`}
              >
                <RefreshCw className={`size-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span className="hidden sm:inline">{syncing ? 'Syncing…' : 'Sync snapshot'}</span>
              </button>
            )}
            <a href={googleDoc.openUrl} target="_blank" rel="noopener noreferrer" className={docToolbarButton}>
              <ExternalLink className="size-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">{ctaLabel}</span>
            </a>
          </>
        }
      >
        <div className="flex h-full min-h-[70dvh] flex-1 flex-col bg-card">
          <p className="shrink-0 border-b border-border bg-muted/40 px-4 py-1.5 text-xs text-muted-foreground">
            {embedMode === 'edit'
              ? `Editing live in ${googleDoc.label}. Use Sync snapshot to save a versioned copy into Research Workspace.`
              : `Embedded ${googleDoc.label} preview. If a private file doesn’t load here, use ${ctaLabel} or Sync snapshot.`}
          </p>
          <iframe
            key={iframeSrc}
            src={iframeSrc}
            title={`${version.title || googleDoc.label} (${embedMode === 'edit' ? 'live editor' : 'preview'})`}
            referrerPolicy="no-referrer"
            allow="clipboard-read; clipboard-write"
            className="min-h-[65dvh] w-full flex-1 border-0 bg-card"
          />
        </div>
      </DocumentCanvasShell>
    );
  }

  return (
    <DocumentCanvasShell
      kind="LINK"
      subtitle={paperVersionLabel(version)}
      zoom={zoom}
      onZoomChange={setZoom}
      leading={leading}
      banner={banner}
      ariaLabel={`Linked document, ${paperVersionLabel(version)}`}
      status={host ? <span className="truncate">{host}</span> : undefined}
      actions={
        <>
          {extraActions}
          {destination && (
            <a href={destination} target="_blank" rel="noopener noreferrer" className={docToolbarButton}>
              <ExternalLink className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">{ctaLabel}</span>
            </a>
          )}
        </>
      }
    >
      <div className="px-3 py-6 sm:px-6 sm:py-8">
        <DocumentPaperSheet zoom={zoom} className="flex min-h-[65dvh] flex-col items-center justify-center gap-4 px-6 py-12 text-center sm:px-14">
          <span className="grid size-12 place-items-center rounded-lg border border-border bg-muted text-primary">
            <Link2 className="size-5" aria-hidden="true" />
          </span>
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">{label}{host ? ` · ${host}` : ''}</p>
            <h2 className="wrap-anywhere font-serif text-2xl font-semibold text-foreground">{version.title || label}</h2>
          </div>
          {version.changeNote && (
            <p className="max-w-lg whitespace-pre-wrap wrap-anywhere rounded-lg border border-border bg-muted/60 px-4 py-3 text-sm text-foreground">
              {version.changeNote}
            </p>
          )}
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
            {destination
              ? 'This version is hosted outside Research Workspace. Open it in a new tab to read or edit it there, or create a workspace draft to co-author inline.'
              : 'This link is unavailable. Add a new version with a valid link.'}
          </p>
          {destination && (
            <a
              href={destination}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {ctaLabel} <ExternalLink className="size-4" aria-hidden="true" />
            </a>
          )}
        </DocumentPaperSheet>
      </div>
    </DocumentCanvasShell>
  );
}

function EmptySectionView({
  title,
  onUpload,
  onStartDraft,
  creatingDraft,
  canUpload = true,
}: {
  title: string;
  onUpload: () => void;
  onStartDraft: () => void;
  creatingDraft: boolean;
  canUpload?: boolean;
}) {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-background px-6 py-12">
      <div className="flex w-full max-w-md flex-col items-center gap-3 text-center">
        <span className="grid size-12 place-items-center rounded-xl border border-border bg-card text-muted-foreground">
          <FileText className="size-5" aria-hidden="true" />
        </span>
        <h2 className="font-serif text-2xl font-semibold text-foreground">
          No version in {title} yet
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Upload a PDF, Word document, presentation, or link to start tracking versions here.
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onUpload}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Upload className="size-4" aria-hidden="true" />
            {canUpload ? 'Upload file or link' : 'Add linked version'}
          </button>
          <button
            type="button"
            disabled={creatingDraft}
            onClick={onStartDraft}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
          >
            <FilePenLine className="size-4" aria-hidden="true" />
            {creatingDraft ? 'Creating…' : 'Or write a plain-text draft'}
          </button>
        </div>
      </div>
    </div>
  );
}

function UploadedSectionView({
  version,
  projectId,
  focusPage,
  leading,
  extraActions,
  banner,
}: {
  version: PaperVersion;
  projectId: number;
  focusPage?: { page: number; thread: string };
  leading?: React.ReactNode;
  extraActions?: React.ReactNode;
  banner?: React.ReactNode;
}) {
  const { fileId, fileType } = version;
  const [result, setResult] = useState<{ blob?: Blob; url?: string; failed?: boolean }>({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!fileId) return;
    const controller = new AbortController();
    let objectUrl: string | undefined;
    setResult({});
    getFile(fileId, controller.signal, projectId).then(
      blob => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setResult({ blob, url: objectUrl });
      },
      () => { if (!controller.signal.aborted) setResult({ failed: true }); },
    );
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [fileId, attempt, projectId]);

  const format = fileType?.toUpperCase() || (result.blob?.type === 'application/pdf' ? 'PDF' : 'File');
  const extension = ['PDF', 'DOCX', 'PPTX'].includes(format) ? `.${format.toLowerCase()}` : '';
  const downloadName = version.sourceMapping?.sourceFileName || `research-document${extension}`;
  const pageWindow =
    version.sourceMapping?.startPage && version.sourceMapping?.endPage
      ? { startPage: version.sourceMapping.startPage, endPage: version.sourceMapping.endPage }
      : undefined;
  const sectionWindow =
    version.sourceMapping?.sectionTitle || version.sourceMapping?.rawHeading
      ? {
          sectionTitle: version.sourceMapping.sectionTitle,
          rawHeading: version.sourceMapping.rawHeading,
          nextSectionTitle: version.sourceMapping.nextSectionTitle,
          nextRawHeading: version.sourceMapping.nextRawHeading,
        }
      : undefined;
  const download = result.url && (
    <a className={docToolbarButton} href={result.url} download={downloadName} title="Download original">
      <Download className="size-3.5" aria-hidden="true" />
      <span className="hidden xl:inline">Download</span>
    </a>
  );

  return (
    <UnifiedFileViewer
      blob={result.blob}
      fileType={fileType}
      subtitle={paperVersionLabel(version)}
      leading={leading}
      banner={banner}
      focusPage={focusPage}
      pageWindow={pageWindow}
      sectionWindow={sectionWindow}
      loading={!!fileId && !result.blob && !result.failed}
      failed={result.failed}
      missing={!fileId}
      onRetry={() => setAttempt(a => a + 1)}
      actions={
        <>
          {extraActions}
          {download}
        </>
      }
    />
  );
}

// ─── main ────────────────────────────────────────────────────────────────────

export function PaperWorkspace() {
  const { id, sectionId } = useParams<{ id: string; sectionId: string }>();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const linkedComment = search.get('comment');
  const { projects, status: projectStatus } = useProjects();
  const currentUser = useCurrentUser();
  const { user } = useAuth();

  const project = projects.find(p => p.id === Number(id));
  const members = useProjectRoster(project);
  const [sections, saveSections, paperStatus] = usePaperSections(project?.id ?? 0);
  const section = sections.find(s => s.id === sectionId);
  const [versionChoice, setVersionChoice] = useState<{ sectionKey: string; versionNumber: number }>();
  const sectionKey = `${id}:${sectionId}`;
  const latestVersion = section?.versions[0];
  const currentVersion = (versionChoice?.sectionKey === sectionKey
    ? section?.versions.find(version => version.versionNumber === versionChoice.versionNumber)
    : undefined) ?? latestVersion;
  const isExternal = currentVersion?.type === 'link';

  const [commentsBySection, saveComments] = usePaperComments(project?.id ?? 0);
  const [tasks, saveTasks] = useTasks(project?.id ?? 0);
  const [projectResources] = useResources(project && !project.shared ? project.id : 0);
  const [libraryItems] = useLibraryItems();
  const [taskDraft, setTaskDraft] = useState<{ sectionKey: string; thread?: CommentThread }>();
  const threadKey = sectionId ?? '';
  const threads = commentsBySection[threadKey] ?? [];
  const setThreads = (update: (previous: CommentThread[]) => CommentThread[]) =>
    saveComments(previous => ({ ...previous, [threadKey]: update(previous[threadKey] ?? []) }));
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [navOpen, setNavOpen] = useState(true);
  const [commentsOpen, setCommentsOpen] = useState(() => !!linkedComment);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [compactPane, setCompactPane] = useState<'document' | 'sections' | 'comments'>('document');
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 72rem)').matches);
  const [reviewTab, setReviewTab] = useState<'comments' | 'ai'>('comments');
  const [addingComment, setAddingComment] = useState(false);
  const [selection, setSelection] = useState<PaperSelection>();
  const [inlineSelection, setInlineSelection] = useState<PaperSelection>();
  const [aiExcerpt, setAIExcerpt] = useState('');
  const [draftDirty, setDraftDirty] = useState(false);
  const [creatingDraft, setCreatingDraft] = useState(false);
  const [anchorState, setAnchorState] = useState<'found' | 'missing'>();
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const query = window.matchMedia('(min-width: 72rem)');
    const sync = () => setWide(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  const sectionsVisible = wide ? navOpen : compactPane === 'sections';
  const commentsVisible = wide ? commentsOpen : compactPane === 'comments';
  const documentVisible = wide || compactPane === 'document';
  const unresolved = threads.filter(thread => !thread.resolved).length;
  const headerToggleClass =
    'inline-flex h-9 min-w-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-expanded:bg-muted aria-expanded:text-foreground';

  // Reset state when section changes
  useEffect(() => {
    setActiveThreadId(linkedComment);
    if (linkedComment) {
      setReviewTab('comments');
      setCommentsOpen(true);
      setCompactPane('comments');
    }
  }, [id, sectionId, linkedComment]);

  useEffect(() => {
    setVersionChoice(undefined);
    setTaskDraft(undefined);
    setSelection(undefined);
    setInlineSelection(undefined);
    setAIExcerpt('');
  }, [id, sectionId]);

  const activeThread = threads.find(thread => thread.id === activeThreadId);
  const activeAnchor = activeThread?.anchor;
  const visibleAnchor = activeAnchor?.version === currentVersion?.versionNumber ? activeAnchor : undefined;
  const focusPage = visibleAnchor?.page && activeThread ? { page: visibleAnchor.page, thread: activeThread.id } : undefined;
  useEffect(() => {
    if (!activeThread?.quote || !visibleAnchor || visibleAnchor.kind === 'draft' || !documentVisible) return;
    const preview = previewRef.current;
    if (!preview) return;
    setAnchorState(undefined);
    const find = () => {
      const target = visibleAnchor.kind === 'pdf'
        ? preview.querySelector<HTMLElement>(`[data-pdf-page="${Number(visibleAnchor.page)}"] .paper-pdf-text`)
        : preview.querySelector<HTMLElement>('[data-paper-docx]');
      if (!target?.textContent) return false;
      const found = highlightQuote(target, activeThread.quote!, visibleAnchor.start);
      setAnchorState(found ? 'found' : 'missing');
      return found;
    };
    const observer = new MutationObserver(() => { find(); });
    observer.observe(preview, { childList: true, subtree: true, characterData: true });
    find();
    return () => {
      observer.disconnect();
      globalThis.CSS?.highlights?.delete('paper-comment-anchor');
    };
  }, [activeThread, documentVisible, visibleAnchor]);

  function captureSelection() {
    const picked = document.getSelection();
    if (!picked?.rangeCount || picked.isCollapsed || !currentVersion || !previewRef.current) return;
    const range = picked.getRangeAt(0);
    const root = (range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement)
      ?.closest<HTMLElement>('.paper-pdf-text, [data-paper-docx]');
    if (!root || !previewRef.current.contains(root) || !root.contains(range.endContainer)) return;
    const prefix = document.createRange();
    prefix.selectNodeContents(root);
    prefix.setEnd(range.startContainer, range.startOffset);
    const raw = range.toString();
    const quote = raw.trim().slice(0, 2000);
    if (!quote) return;
    const page = root.closest<HTMLElement>('[data-pdf-page]')?.dataset.pdfPage;
    setSelection({ quote, anchor: {
      version: currentVersion.versionNumber, start: prefix.toString().length + raw.length - raw.trimStart().length,
      kind: page ? 'pdf' : 'docx', ...(page ? { page: Number(page) } : {}),
    } });
  }

  function selectThread(commentId: string) {
    setActiveThreadId(commentId);
    const anchor = threads.find(thread => thread.id === commentId)?.anchor;
    if (anchor && anchor.version !== currentVersion?.versionNumber && !draftDirty) {
      setVersionChoice({ sectionKey, versionNumber: anchor.version });
    }
  }

  const handleResolve = (threadId: string) => {
    void setThreads(prev => prev.map(t => t.id === threadId ? { ...t, resolved: true } : t))
      .then(() => toast.success('Comment resolved')).catch(() => {});
  };

  const handleAddReply = async (threadId: string, text: string) => {
    const reply: CommentReply = {
      id: `reply-${crypto.randomUUID()}`,
      author: currentUser.name,
      initials: currentUser.initials,
      color: 'bg-accent text-accent-foreground',
      text,
      timestamp: new Date().toLocaleString(),
      createdAt: new Date().toISOString(),
      authorAccountId: user?.id,
    };
    await setThreads(prev => prev.map(t =>
      t.id === threadId ? { ...t, replies: [...t.replies, reply] } : t
    ));
  };

  const handleAddComment = async (text: string, selection?: PaperSelection) => {
    const newThread: CommentThread = {
      id: `thread-${crypto.randomUUID()}`,
      author: currentUser.name,
      initials: currentUser.initials,
      color: 'bg-accent text-accent-foreground',
      text,
      quote: selection?.quote,
      anchor: selection?.anchor,
      timestamp: new Date().toLocaleString(),
      createdAt: new Date().toISOString(),
      authorAccountId: user?.id,
      resolved: false,
      replies: [],
    };
    await setThreads(prev => [newThread, ...prev]);
    setActiveThreadId(newThread.id);
    toast.success('Comment added');
  };

  // Prev / next section (skip internal unified-manuscript composition container)
  const navSections = sections.filter(s => s.id !== UNIFIED_MANUSCRIPT_SECTION_ID);
  const currentIdx = navSections.findIndex(s => s.id === sectionId);
  const prevSection = currentIdx > 0 ? navSections[currentIdx - 1] : null;
  const nextSection = currentIdx >= 0 && currentIdx < navSections.length - 1 ? navSections[currentIdx + 1] : null;

  if (!project || !section || paperStatus !== 'ready') {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-4">
        <div className="max-w-sm rounded-xl border border-border bg-card p-6 text-center">
          <p role="status" className="mb-4 text-sm text-muted-foreground">
            {projectStatus === 'loading' || paperStatus === 'loading'
              ? 'Loading section…'
              : projectStatus === 'error' || paperStatus === 'error'
                ? 'Section could not be loaded.'
                : 'Section not found.'}
          </p>
          <button
            type="button"
            onClick={() => navigate(project ? `/project/${project.id}?tab=paper` : '/projects')}
            className="min-h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Back to {project ? 'paper' : 'projects'}
          </button>
        </div>
      </div>
    );
  }

  const commentTaskUrl = (commentId: string) => {
    const task = tasks.find(item => item.paperSource?.sectionId === section.id && item.paperSource.commentId === commentId);
    return task ? `/project/${project.id}?tab=tasks&task=${task.id}` : undefined;
  };
  const savePaperTask = async (draft: PaperTaskDraft) => {
    const member = members.find(item => item.name === draft.assignee);
    const task: Task = {
      id: Date.now(),
      title: draft.title.trim(),
      description: draft.description.trim() || undefined,
      assignee: member?.name ?? 'Unassigned',
      initials: member?.initials ?? '—',
      status: 'Pending',
      due: draft.due || 'No due date',
      priority: draft.priority,
      paperSource: { sectionId: section.id, sectionTitle: section.title, commentId: taskDraft?.thread?.id },
    };
    let result = { task, created: false };
    await saveTasks(previous => {
      const saved = addPaperTask(previous, task);
      result = saved;
      return saved.tasks;
    });
    toast.success(result.created ? 'Task added' : 'This comment already has a task', {
      action: { label: 'View task', onClick: () => navigate(`/project/${project.id}?tab=tasks&task=${result.task.id}`) },
    });
    if (result.created) void recordActivity(project.id, { type: 'task', author: currentUser.name, initials: currentUser.initials, action: 'added a paper task', detail: task.title });
  };
  async function makeDraft(copy?: PaperVersion, snapshot = false) {
    let saved = 0;
    await saveSections(previous => previous.map(item => {
      if (item.id !== section?.id) return item;
      const original = copy && item.versions.find(version => version.versionNumber === copy.versionNumber);
      if (copy && (!original || original.draftText !== copy.draftText)) throw new Error('This draft has changed. Reload before creating a version.');
      saved = 1 + Math.max(0, ...item.versions.map(version => version.versionNumber));
      const version: PaperVersion = { versionNumber: saved, type: 'draft', url: '', draftText: copy?.draftText ?? '', draftSnapshot: snapshot, uploadedBy: currentUser.name, uploadedAt: new Date().toISOString() };
      return { ...item, versions: snapshot ? [item.versions[0], version, ...item.versions.slice(1)] : [version, ...item.versions] };
    }));
    if (!saved) throw new Error('Paper section unavailable.');
    if (snapshot) toast.success(`Saved draft snapshot ${saved}`);
    else setVersionChoice({ sectionKey, versionNumber: saved });
  }
  async function startDraft() {
    if (creatingDraft || draftDirty) return;
    setCreatingDraft(true);
    try { await makeDraft(); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Couldn’t create a draft.'); }
    finally { setCreatingDraft(false); }
  }
  async function handleSyncGoogleSnapshot(file: File, fileType: 'DOCX' | 'PPTX' | 'PDF', sourceUrl: string) {
    if (!project || !section) return;
    const targetProjectId = project.id;
    const targetSectionId = section.id;
    const targetSectionTitle = section.title;
    const fileId = await uploadFile(file);
    let draftText: string | undefined;
    try {
      const extracted = await extractDocumentFromBlob(file, file.name, fileType);
      const joined = extracted.pages.map(p => p.text).join('\n\n').trim();
      if (joined) draftText = joined;
    } catch {
      // Snapshot still saves as a formatted file even if text extraction fails.
    }
    let versionNumber = 1;
    await saveSections(previous => previous.map(item => {
      if (item.id !== targetSectionId) return item;
      versionNumber = 1 + Math.max(0, ...item.versions.map(v => v.versionNumber));
      const snapshot: PaperVersion = {
        versionNumber,
        type: 'file',
        fileType,
        fileId,
        url: sourceUrl,
        title: file.name,
        draftText,
        uploadedBy: currentUser.name,
        uploadedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        changeNote: 'Synced snapshot from Google Docs',
      };
      return { ...item, versions: [snapshot, ...item.versions] };
    }));
    setVersionChoice(undefined);
    toast.success(`Synced v${versionNumber} from Google Docs`);
    void recordActivity(targetProjectId, {
      type: 'upload',
      author: currentUser.name,
      initials: currentUser.initials,
      action: 'synced a Google Docs snapshot',
      detail: `${targetSectionTitle} v${versionNumber}`,
    });
  }
  function openReview(tab: 'comments' | 'ai') {
    setReviewTab(tab); setCommentsOpen(true); if (!wide) setCompactPane('comments');
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <header className="flex h-13 shrink-0 items-center gap-2 border-b border-border bg-card px-2.5 sm:px-4">
        <button
          type="button"
          onClick={() => navigate(`/project/${project.id}?tab=paper`)}
          className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          aria-label="Back to paper versions"
          title="Back to paper versions"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
        </button>

        {/* Clean single-row editorial breadcrumb */}
        <div className="flex min-w-0 flex-1 items-center gap-1.5 text-sm">
          <Link
            to={`/project/${project.id}`}
            className="hidden max-w-[14rem] truncate font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline"
          >
            {project.title}
          </Link>
          <ChevronRight className="hidden size-3.5 shrink-0 text-muted-foreground/60 sm:inline" aria-hidden="true" />
          <h1 className="truncate font-semibold text-foreground">{section.title}</h1>
        </div>

        {/* Quiet repository studio controls */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-ring"
          >
            <Upload className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{project.shared ? 'Add link' : 'Upload version'}</span>
          </button>

          <span aria-hidden="true" className="mx-0.5 hidden h-4 w-px bg-border sm:block" />

          <button
            type="button"
            onClick={() => (wide ? setNavOpen(open => !open) : setCompactPane(pane => (pane === 'sections' ? 'document' : 'sections')))}
            className={headerToggleClass}
            aria-controls="paper-sections"
            aria-expanded={sectionsVisible}
            aria-label={sectionsVisible ? 'Hide outline' : 'Show outline'}
            title="Outline"
          >
            <PanelLeft className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Outline</span>
          </button>

          <button
            type="button"
            onClick={() => (wide ? setCommentsOpen(open => !open) : setCompactPane(pane => (pane === 'comments' ? 'document' : 'comments')))}
            className={headerToggleClass}
            aria-controls="paper-comments"
            aria-expanded={commentsVisible}
            aria-label={`${commentsVisible ? 'Hide' : 'Show'} review panel (${unresolved} open comments)`}
            title="Review & AI"
          >
            <PanelRight className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Review</span>
            {unresolved > 0 && (
              <span className="text-xs font-semibold tabular-nums text-primary">
                {unresolved}
              </span>
            )}
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="More section actions"
                title="More actions"
                className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                <MoreHorizontal className="size-4" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem data-paper-task-trigger onSelect={() => setTaskDraft({ sectionKey })}>
                <ListPlus className="size-4" aria-hidden="true" />
                <span>Add task for section</span>
              </DropdownMenuItem>
              {currentVersion?.type !== 'draft' && (
                <DropdownMenuItem disabled={creatingDraft} onSelect={() => void startDraft()}>
                  <FilePenLine className="size-4" aria-hidden="true" />
                  <span>{creatingDraft ? 'Creating draft…' : 'Create plain-text draft'}</span>
                </DropdownMenuItem>
              )}
              {currentVersion && (
                <DropdownMenuItem onSelect={() => window.print()}>
                  <Printer className="size-4" aria-hidden="true" />
                  <span>Print</span>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* ── Body: three panels ── */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left — Outline navigator */}
        <aside
          id="paper-sections"
          hidden={!sectionsVisible}
          className={`min-w-0 shrink-0 overflow-hidden border-r border-border bg-card ${wide ? 'w-60' : 'w-full'}`}
        >
          <SectionNav
            sections={navSections}
            currentId={section.id}
            projectId={project.id}
            onNavigate={() => {
              if (!wide) setCompactPane('document');
            }}
          />
        </aside>

        {/* Center — Unified Google Docs-style document canvas */}
        <main
          hidden={!documentVisible}
          className={`${documentVisible ? 'flex' : 'hidden'} min-w-0 flex-1 flex-col overflow-hidden`}
        >
          {(() => {
            const versionControl = section.versions.length > 1 && currentVersion ? (
              <WorkspaceSelect
                value={String(currentVersion.versionNumber)}
                onValueChange={next => {
                  setSelection(undefined);
                  setVersionChoice({ sectionKey, versionNumber: Number(next) });
                }}
                disabled={draftDirty}
                ariaLabel="Paper version"
                options={section.versions.map((version, index) => ({
                  value: String(version.versionNumber),
                  label: `${paperVersionLabel(version)}${index === 0 ? ' (current)' : ''}`,
                }))}
                triggerClassName="h-8 max-w-[13rem] px-2.5 text-xs"
              />
            ) : undefined;

            const hasSelectionBanner = !!(selection && selection.anchor.version === currentVersion?.versionNumber);
            const hasMissingAnchor = !!(visibleAnchor && documentVisible && anchorState === 'missing' && visibleAnchor.kind !== 'draft');
            const documentBanner = (hasSelectionBanner || hasMissingAnchor) ? (
              <div className="space-y-1.5">
                {hasSelectionBanner && selection && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="min-w-0 flex-[1_1_12rem] truncate border-l-2 border-primary pl-2 text-xs text-muted-foreground">
                      “{selection.quote}”
                    </p>
                    <button
                      type="button"
                      className={docToolbarButton}
                      onClick={() => { setInlineSelection(selection); setSelection(undefined); openReview('comments'); }}
                    >
                      Comment on selection
                    </button>
                    <button
                      type="button"
                      className={docToolbarButton}
                      onClick={() => { setAIExcerpt(selection.quote); setSelection(undefined); openReview('ai'); }}
                    >
                      Ask AI
                    </button>
                    <button type="button" className={docToolbarButton} onClick={() => setSelection(undefined)}>
                      Dismiss
                    </button>
                  </div>
                )}
                {hasMissingAnchor && (
                  <p role="status" className="text-xs text-muted-foreground">
                    The original passage couldn’t be matched. Its quote is still in the comment.
                  </p>
                )}
              </div>
            ) : undefined;

            return (
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                {!currentVersion && (
                  <EmptySectionView
                    title={section.title}
                    canUpload={!project.shared}
                    onUpload={() => setUploadOpen(true)}
                    onStartDraft={() => void startDraft()}
                    creatingDraft={creatingDraft}
                  />
                )}

                {currentVersion && isExternal && (
                  <ExternalSectionView
                    version={currentVersion}
                    leading={versionControl}
                    banner={documentBanner}
                    onSyncSnapshot={!project.shared ? handleSyncGoogleSnapshot : undefined}
                  />
                )}

                {currentVersion?.type === 'file' && (
                  <div
                    ref={previewRef}
                    onPointerUp={captureSelection}
                    onKeyUp={captureSelection}
                    className="flex min-h-0 flex-1 flex-col overflow-hidden"
                  >
                    <UploadedSectionView
                      key={`${sectionKey}:${currentVersion.versionNumber}:${currentVersion.fileId ?? ''}`}
                      version={currentVersion}
                      projectId={project.id}
                      focusPage={focusPage}
                      leading={versionControl}
                      banner={documentBanner}
                    />
                  </div>
                )}

                {currentVersion?.type === 'draft' && (
                  <WorkspaceDraft
                    key={`${sectionKey}:${currentVersion.versionNumber}`}
                    version={currentVersion}
                    subtitle={paperVersionLabel(currentVersion)}
                    leading={versionControl}
                    banner={documentBanner}
                    activeAnchor={activeThread}
                    onDirty={setDraftDirty}
                    onSelection={setSelection}
                    onSave={async (text, expected) => {
                      await saveSections(previous => previous.map(item => {
                        if (item.id !== section.id) return item;
                        const existing = item.versions.find(version => version.versionNumber === currentVersion.versionNumber);
                        if (!existing || existing.type !== 'draft' || existing.draftSnapshot || (existing.draftText ?? '') !== expected) throw new Error('A newer edit exists. Copy your unsaved changes before reloading.');
                        return { ...item, versions: item.versions.map(version => version.versionNumber === existing.versionNumber ? { ...version, draftText: text, uploadedAt: new Date().toISOString() } : version) };
                      }));
                    }}
                    onCheckpoint={() => makeDraft(currentVersion, true)}
                    onCopy={() => makeDraft(currentVersion)}
                  />
                )}
              </div>
            );
          })()}

          {/* Quiet Prev / Next section footer */}
          {(prevSection || nextSection) && (
            <nav
              aria-label="Adjacent paper sections"
              className="doc-viewer-chrome flex h-10 shrink-0 items-center justify-between gap-2 border-t border-border bg-card px-3 sm:px-4"
            >
              {prevSection ? (
                <button
                  type="button"
                  onClick={() => navigate(`/project/${project.id}/paper/${prevSection.id}`)}
                  className="inline-flex h-8 min-w-0 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <ChevronLeft className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{prevSection.title}</span>
                </button>
              ) : (
                <div />
              )}
              {currentIdx >= 0 && (
                <span className="hidden shrink-0 text-xs tabular-nums text-muted-foreground sm:inline">
                  Section {currentIdx + 1} of {navSections.length}
                </span>
              )}
              {nextSection ? (
                <button
                  type="button"
                  onClick={() => navigate(`/project/${project.id}/paper/${nextSection.id}`)}
                  className="inline-flex h-8 min-w-0 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span className="truncate">{nextSection.title}</span>
                  <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
                </button>
              ) : (
                <div />
              )}
            </nav>
          )}
        </main>

        {/* Right — Unified Review & Research AI panel (single clean header) */}
        <aside
          id="paper-comments"
          aria-label="Paper review"
          hidden={!commentsVisible}
          className={`min-w-0 shrink-0 overflow-hidden border-l border-border bg-card ${wide ? 'w-80' : 'w-full'}`}
        >
          <div className="flex h-full flex-col overflow-hidden">
            <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border px-2.5">
              <div
                role="group"
                aria-label="Review mode"
                className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={reviewTab === 'comments'}
                  onClick={() => setReviewTab('comments')}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                    reviewTab === 'comments'
                      ? 'bg-card font-semibold text-foreground shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span>Comments</span>
                  {unresolved > 0 && (
                    <span className="text-xs tabular-nums text-primary">{unresolved}</span>
                  )}
                </button>
                <button
                  type="button"
                  aria-pressed={reviewTab === 'ai'}
                  onClick={() => setReviewTab('ai')}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                    reviewTab === 'ai'
                      ? 'bg-card font-semibold text-foreground shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <MessageSquareText className="size-3" aria-hidden="true" />
                  <span>Ask AI</span>
                </button>
              </div>

              {reviewTab === 'comments' && (
                <button
                  type="button"
                  onClick={() => setAddingComment(p => !p)}
                  aria-expanded={addingComment}
                  className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-semibold text-primary transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  <span>Add</span>
                </button>
              )}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto" hidden={reviewTab !== 'comments'}>
              <CommentsPanel
                key={threadKey}
                threads={threads}
                activeId={activeThreadId}
                onSelect={selectThread}
                onResolve={handleResolve}
                onAddReply={handleAddReply}
                onAddComment={handleAddComment}
                members={members}
                onMakeTask={thread => setTaskDraft({ sectionKey, thread })}
                taskUrl={commentTaskUrl}
                inlineSelection={inlineSelection}
                clearInline={() => setInlineSelection(undefined)}
                onShowAnchor={commentId => {
                  selectThread(commentId);
                  if (!wide) setCompactPane('document');
                }}
                isAdding={addingComment}
                setIsAdding={setAddingComment}
              />
            </div>

            {reviewTab === 'ai' && (
              <div className="min-h-0 flex-1 overflow-y-auto">
                <AskPaperAI
                  key={sectionKey}
                  projectId={project.id}
                  selection={aiExcerpt}
                  sections={navSections}
                  resources={project.shared ? [] : projectResources}
                  libraryItems={project.shared ? [] : libraryItems}
                />
              </div>
            )}
          </div>
        </aside>
      </div>
      {taskDraft?.sectionKey === sectionKey && <PaperTaskDialog
        section={section.title}
        members={members}
        defaults={taskDraft.thread ? {
          title: taskDraft.thread.text.replace(/\s+/g, ' ').trim().slice(0, 140),
          description: taskDraft.thread.text.slice(0, 4000),
        } : undefined}
        onClose={() => setTaskDraft(undefined)}
        onSave={savePaperTask}
      />}
      <AddVersionModal
        isOpen={uploadOpen}
        sectionTitle={section.title}
        nextVersion={1 + Math.max(0, ...section.versions.map(v => v.versionNumber))}
        onClose={() => setUploadOpen(false)}
        allowUpload={!project.shared}
        onAdd={async version => {
          let versionNumber = version.versionNumber;
          await saveSections(prev =>
            prev.map(s =>
              s.id === section.id
                ? {
                    ...s,
                    versions: [
                      {
                        ...version,
                        versionNumber: (versionNumber = 1 + Math.max(0, ...s.versions.map(v => v.versionNumber))),
                      },
                      ...s.versions,
                    ],
                  }
                : s,
            ),
          );
          setVersionChoice(undefined);
          toast.success(`v${versionNumber} added to ${section.title}`);
          void recordActivity(project.id, {
            type: 'upload',
            author: currentUser.name,
            initials: currentUser.initials,
            action: version.type === 'link' ? 'added a linked version' : 'uploaded a version',
            detail: `${section.title} v${versionNumber}`,
          });
        }}
      />
    </div>
  );
}
