import React, { useState, useRef, useEffect } from 'react';
import { Link, useParams, useNavigate, useSearchParams } from 'react-router';
import {
  ArrowLeft, ChevronRight, ChevronLeft, ExternalLink, MessageSquare,
  CheckCircle2, Plus, FileText, Link2, PanelLeft, Download, ListPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { useProjects } from '../context/ProjectsContext';
import { PaperSection, PaperVersion, paperVersionLabel } from '../data/paper';
import { usePaperComments, usePaperSections, useTasks } from '../context/AppStore';
import { useCurrentUser } from '../context/CurrentUser';
import type { DocParagraph } from '../data/documentContent';
import type { CommentThread, CommentReply } from '../data/comments';
import { getFile, recordActivity, safeWebUrl } from '../utils/api';
import { DocxPreview, PdfPreview, PreviewMessage, readerControl } from './PaperFilePreview';
import { MentionComposer, PaperTaskDialog, type PaperTaskDraft } from './PaperTeamActions';
import type { ProjectMember } from '../data/projects';
import type { Task } from '../data/tasks';
import { addPaperTask } from '../utils/paperTasks';

// ─── text highlight renderer ─────────────────────────────────────────────────

function renderWithHighlights(
  text: string,
  quotes: Array<{ id: string; quote: string; active: boolean }>,
  onQuoteClick: (id: string) => void,
): React.ReactNode {
  if (quotes.length === 0) return text;

  // Find first matching quote in this text
  let result: React.ReactNode = text;
  for (const { id, quote, active } of quotes) {
    const idx = text.toLowerCase().indexOf(quote.toLowerCase());
    if (idx === -1) continue;
    const before = text.slice(0, idx);
    const match = text.slice(idx, idx + quote.length);
    const after = text.slice(idx + quote.length);
    result = (
      <>
        {before}
        <mark
          onClick={() => onQuoteClick(id)}
          className={`cursor-pointer rounded px-0.5 transition-colors ${
            active
              ? 'bg-amber-200 text-amber-900'
              : 'bg-amber-100 text-amber-800 hover:bg-amber-200'
          }`}
        >
          {match}
        </mark>
        {after}
      </>
    );
    break;
  }
  return result;
}

// ─── document renderer ───────────────────────────────────────────────────────

function DocumentBody({
  paragraphs,
  comments,
  activeThreadId,
  onQuoteClick,
}: {
  paragraphs: DocParagraph[];
  comments: CommentThread[];
  activeThreadId: string | null;
  onQuoteClick: (id: string) => void;
}) {
  const quotes = comments
    .filter(c => c.quote)
    .map(c => ({ id: c.id, quote: c.quote!, active: c.id === activeThreadId }));

  return (
    <article className="prose prose-gray max-w-none">
      {paragraphs.map(p => {
        const q = quotes.filter(q => !p.id || true); // all quotes eligible per paragraph
        const content = renderWithHighlights(p.text, q, onQuoteClick);

        if (p.type === 'h1') return (
          <h1 key={p.id} className="text-xl font-bold text-gray-900 leading-snug mb-2 mt-0">
            {p.text}
          </h1>
        );
        if (p.type === 'h2') return (
          <h2 key={p.id} className="text-base font-semibold text-gray-800 mt-7 mb-2 border-b border-gray-100 pb-1">
            {p.text}
          </h2>
        );
        if (p.type === 'h3') return (
          <h3 key={p.id} className="text-sm font-semibold text-gray-700 mt-5 mb-1.5">
            {p.text}
          </h3>
        );
        if (p.type === 'caption') return (
          <p key={p.id} className="text-xs text-gray-400 italic mb-4 border-l-2 border-gray-200 pl-3">
            {p.text}
          </p>
        );
        if (p.type === 'figure') return (
          <div key={p.id} className="my-4 bg-gray-50 border border-gray-200 rounded-lg p-6 flex items-center justify-center">
            <span className="text-xs text-gray-400">{p.text}</span>
          </div>
        );
        return (
          <p key={p.id} className="text-sm text-gray-700 leading-7 mb-4">
            {content}
          </p>
        );
      })}
    </article>
  );
}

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
  return (
    <nav className="flex h-full flex-col" aria-label="Paper sections">
      <div className="border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold text-foreground">Sections</h2>
      </div>
      <div className="flex-1 overflow-y-auto py-2">
        {sections.map(s => {
          const isCurrent = s.id === currentId;
          const filled = s.versions.length > 0;
          return (
            <button
              key={s.id}
              onClick={() => { navigate(`/project/${projectId}/paper/${s.id}`); onNavigate(); }}
              aria-current={isCurrent ? 'page' : undefined}
              className={`flex min-h-11 w-full items-center gap-2 px-4 py-2.5 text-left focus-visible:-outline-offset-2 ${
                isCurrent ? 'bg-accent text-accent-foreground' : 'text-foreground hover:bg-muted'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full flex-none ${
                filled ? 'bg-blue-400' : 'bg-gray-200'
              }`} />
              <span className={`min-w-0 text-sm ${isCurrent ? 'font-semibold' : 'font-medium'}`}>
                {s.title}
              </span>
              {filled && (
                <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                  v{s.versions[0].versionNumber}
                </span>
              )}
            </button>
          );
        })}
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
}: {
  thread: CommentThread;
  isActive: boolean;
  onSelect: () => void;
  onResolve: (id: string) => void;
  onAddReply: (id: string, text: string) => Promise<void>;
  members: ProjectMember[];
  onMakeTask: () => void;
  taskUrl?: string;
}) {
  const [replyOpen, setReplyOpen] = useState(false);

  return (
    <div
      onClick={onSelect}
      className={`rounded-xl border transition-all cursor-pointer ${
        isActive
          ? 'border-blue-300 shadow-sm bg-white'
          : thread.resolved
            ? 'border-gray-100 bg-gray-50 opacity-60 hover:opacity-80'
            : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm'
      }`}
    >
      <div className="p-3">
        {/* Quote */}
        {thread.quote && (
          <p className="text-[10px] text-amber-700 bg-amber-50 border-l-2 border-amber-300 pl-2 py-0.5 rounded-r mb-2 line-clamp-2">
            "{thread.quote}"
          </p>
        )}

        {/* Author row */}
        <div className="flex items-center gap-2 mb-1.5">
          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold flex-none ${thread.color}`}>
            {thread.initials}
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-xs font-semibold text-gray-800">{thread.author.split(' ')[0]}</span>
          </div>
          <div className="flex items-center gap-1 flex-none">
            {thread.resolved && (
              <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
            )}
            {!thread.resolved && (
              <button
                onClick={e => { e.stopPropagation(); onResolve(thread.id); }}
                className="p-1 text-gray-300 hover:text-green-500 transition-colors"
                title="Mark resolved"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <p className="whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed text-foreground">{thread.text}</p>
        <p className="text-[10px] text-gray-400 mt-1">{thread.timestamp}</p>

        {/* Replies */}
        {thread.replies.length > 0 && (
          <div className="mt-2 pt-2 border-t border-gray-100 space-y-2">
            {thread.replies.map(reply => (
              <div key={reply.id} className="flex items-start gap-2">
                <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[8px] font-bold flex-none mt-0.5 ${reply.color}`}>
                  {reply.initials}
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-[10px] font-semibold text-gray-700">{reply.author.split(' ')[0]}</span>
                  <p className="mt-0.5 whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed text-foreground">{reply.text}</p>
                  <p className="text-[9px] text-gray-400 mt-0.5">{reply.timestamp}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Reply toggle */}
        <div className="mt-2 flex flex-wrap gap-1 border-t border-border pt-1">
          {!thread.resolved && !replyOpen && <button type="button" className={readerControl} onClick={e => { e.stopPropagation(); setReplyOpen(true); }}>Reply</button>}
          {taskUrl ? <Link to={taskUrl} className={readerControl}>View task</Link>
            : <button type="button" className={readerControl} onClick={e => { e.stopPropagation(); onMakeTask(); }}><ListPlus className="size-4" aria-hidden="true" /> Create task</button>}
        </div>
      </div>

      {/* Reply form */}
      {replyOpen && !thread.resolved && (
        <div className="px-3 pb-3 border-t border-gray-100 pt-2" onClick={e => e.stopPropagation()}>
          <MentionComposer label="Write a reply" submitLabel="Send reply" members={members}
            onSubmit={text => onAddReply(thread.id, text)} onCancel={() => setReplyOpen(false)} />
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
}: {
  threads: CommentThread[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onResolve: (id: string) => void;
  onAddReply: (threadId: string, text: string) => Promise<void>;
  onAddComment: (text: string) => Promise<void>;
  members: ProjectMember[];
  onMakeTask: (thread: CommentThread) => void;
  taskUrl: (commentId: string) => string | undefined;
}) {
  const [isAdding, setIsAdding] = useState(false);
  const activeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeId && activeRef.current) {
      activeRef.current.scrollIntoView({ block: 'nearest' });
    }
  }, [activeId, threads]);

  const open = threads.filter(t => !t.resolved);
  const resolved = threads.filter(t => t.resolved);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 flex-none">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-3.5 h-3.5 text-gray-400" />
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest">
            Comments
          </p>
          {open.length > 0 && (
            <span className="text-[9px] font-bold bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded-full">
              {open.length}
            </span>
          )}
        </div>
        <button
          onClick={() => setIsAdding(p => !p)}
          aria-expanded={isAdding}
          className={readerControl}
        >
          <Plus className="w-3 h-3" /> Add
        </button>
      </div>

      {/* Add comment form */}
      {isAdding && (
        <div className="px-3 py-3 border-b border-gray-100 flex-none bg-blue-50">
          <MentionComposer label="Comment on this section" submitLabel="Post comment" members={members}
            onSubmit={onAddComment} onCancel={() => setIsAdding(false)} />
        </div>
      )}

      {/* Thread list */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
        {threads.length === 0 && (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <MessageSquare className="w-8 h-8 text-gray-200 mb-3" />
            <p className="text-xs font-medium text-gray-400">No comments yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Use Add to leave a comment on this section.</p>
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
            />
          </div>
        ))}

        {resolved.length > 0 && (
          <>
            <p className="text-[9px] font-semibold text-gray-300 uppercase tracking-widest pt-2">Resolved</p>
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

function ExternalSectionView({ version }: { version: PaperVersion }) {
  const destination = safeWebUrl(version.url);
  const host = destination ? new URL(destination).hostname : '';
  const label = host === 'docs.google.com' ? 'Google Docs'
    : host === 'overleaf.com' || host.endsWith('.overleaf.com') ? 'Overleaf'
    : host === 'notion.so' || host.endsWith('.notion.so') ? 'Notion' : 'Linked document';

  return (
    <article className="rounded-xl border border-border bg-card shadow-sm">
      <div className="border-b border-border px-4 py-3 text-sm font-medium text-muted-foreground">
        External link · {paperVersionLabel(version)}
      </div>
      <div className="flex flex-col items-center gap-3 rounded-b-xl bg-muted px-4 py-8 text-center">
        <span className="grid size-11 place-items-center rounded-lg border border-border bg-card text-primary">
          <Link2 className="size-5" aria-hidden="true" />
        </span>
        <h2 className="font-serif text-2xl text-foreground">{label}</h2>
        <p className="max-w-sm text-sm text-muted-foreground">{destination
          ? 'This version is hosted outside Research Workspace. Open it in a new tab to read or edit it there.'
          : 'This link is unavailable. Add a new version with a valid link.'}</p>
        {destination && <a href={destination} target="_blank" rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          Open original <ExternalLink className="size-4" aria-hidden="true" />
        </a>}
      </div>
    </article>
  );
}

function UploadedSectionView({ version }: { version: PaperVersion }) {
  const { fileId, fileType } = version;
  const [result, setResult] = useState<{ blob?: Blob; url?: string; failed?: boolean }>({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!fileId) return;
    const controller = new AbortController();
    let objectUrl: string | undefined;
    setResult({});
    getFile(fileId, controller.signal).then(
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
  }, [fileId, attempt]);

  const format = fileType?.toUpperCase() || (result.blob?.type === 'application/pdf' ? 'PDF' : 'File');
  const extension = ['PDF', 'DOCX', 'PPTX'].includes(format) ? `.${format.toLowerCase()}` : '';
  const download = result.url && <a className={readerControl} href={result.url} download={`research-document${extension}`}><Download className="size-4" aria-hidden="true" /> Download original</a>;

  if (result.blob && format === 'PDF') {
    return (
      <article aria-label={`PDF reader, ${paperVersionLabel(version)}`} className="min-w-0 rounded-xl border border-border bg-card shadow-sm">
        <PdfPreview blob={result.blob} actions={<>
          <span className="rounded bg-accent px-2 py-1 text-xs font-semibold text-accent-foreground">{paperVersionLabel(version)}</span>
          {download}
        </>} />
      </article>
    );
  }

  return (
    <article className="rounded-xl border border-border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="rounded bg-accent px-2 py-1 text-xs font-semibold text-accent-foreground">{format}</span>
          <p className="text-sm font-medium text-foreground">{paperVersionLabel(version)}</p>
        </div>
        {download}
        {result.failed && <button type="button" className={readerControl} onClick={() => setAttempt(a => a + 1)}>Retry download</button>}
      </div>
      {result.blob ? format === 'DOCX' ? <DocxPreview blob={result.blob} />
        : format === 'PPTX' ? <PreviewMessage title="Slide deck" detail="Download the original to view the slides in PowerPoint or another presentation app." />
        : <PreviewMessage title="No in-app preview" detail="Download the original to open this file in a compatible app." />
        : result.failed ? <PreviewMessage title="File couldn’t be loaded" detail="Retry the download to open this document." state="alert" />
        : fileId ? <PreviewMessage title="Loading document" detail="Retrieving the private file…" state="status" />
        : <PreviewMessage title="File unavailable" detail="This version has no private file attached. Add a replacement from the Paper tab." />}
    </article>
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

  const project = projects.find(p => p.id === Number(id));
  const [sections, , paperStatus] = usePaperSections(project?.id ?? 0);
  const section = sections.find(s => s.id === sectionId);
  const [versionChoice, setVersionChoice] = useState<{ sectionKey: string; versionNumber: number }>();
  const sectionKey = `${id}:${sectionId}`;
  const latestVersion = section?.versions[0];
  const currentVersion = (versionChoice?.sectionKey === sectionKey
    ? section?.versions.find(version => version.versionNumber === versionChoice.versionNumber)
    : undefined) ?? latestVersion;
  const isExternal = currentVersion?.type === 'link';

  const [commentsBySection, saveComments] = usePaperComments(id ?? '');
  const [tasks, saveTasks] = useTasks(project?.id ?? 0);
  const [taskDraft, setTaskDraft] = useState<{ sectionKey: string; thread?: CommentThread }>();
  const threadKey = sectionId ?? '';
  const threads = commentsBySection[threadKey] ?? [];
  const setThreads = (update: (previous: CommentThread[]) => CommentThread[]) =>
    saveComments(previous => ({ ...previous, [threadKey]: update(previous[threadKey] ?? []) }));
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [navOpen, setNavOpen] = useState(true);
  const [commentsOpen, setCommentsOpen] = useState(true);
  const [compactPane, setCompactPane] = useState<'document' | 'sections' | 'comments'>('document');
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 72rem)').matches);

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
  const toolClass = 'inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-lg px-2 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring aria-expanded:bg-accent aria-expanded:text-accent-foreground';

  // Reset state when section changes
  useEffect(() => {
    setActiveThreadId(linkedComment);
    if (linkedComment) {
      setCommentsOpen(true);
      setCompactPane('comments');
    }
  }, [id, sectionId, linkedComment]);

  useEffect(() => {
    setVersionChoice(undefined);
    setTaskDraft(undefined);
  }, [id, sectionId]);

  const handleResolve = (threadId: string) => {
    void setThreads(prev => prev.map(t => t.id === threadId ? { ...t, resolved: true } : t))
      .then(() => toast.success('Comment resolved')).catch(() => {});
  };

  const handleAddReply = async (threadId: string, text: string) => {
    const reply: CommentReply = {
      id: `reply-${crypto.randomUUID()}`,
      author: currentUser.name,
      initials: currentUser.initials,
      color: 'bg-indigo-100 text-indigo-700',
      text,
      timestamp: new Date().toLocaleString(),
    };
    await setThreads(prev => prev.map(t =>
      t.id === threadId ? { ...t, replies: [...t.replies, reply] } : t
    ));
  };

  const handleAddComment = async (text: string) => {
    const newThread: CommentThread = {
      id: `thread-${crypto.randomUUID()}`,
      author: currentUser.name,
      initials: currentUser.initials,
      color: 'bg-indigo-100 text-indigo-700',
      text,
      timestamp: new Date().toLocaleString(),
      resolved: false,
      replies: [],
    };
    await setThreads(prev => [newThread, ...prev]);
    setActiveThreadId(newThread.id);
    toast.success('Comment added');
  };

  // Prev / next section
  const currentIdx = sections.findIndex(s => s.id === sectionId);
  const prevSection = currentIdx > 0 ? sections[currentIdx - 1] : null;
  const nextSection = currentIdx < sections.length - 1 ? sections[currentIdx + 1] : null;

  if (!project || !section || paperStatus !== 'ready') {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <div className="text-center">
          <p role="status" className="text-gray-600 mb-4">{projectStatus === 'loading' || paperStatus === 'loading' ? 'Loading section…' : projectStatus === 'error' || paperStatus === 'error' ? 'Section could not be loaded.' : 'Section not found.'}</p>
          <button onClick={() => navigate(project ? `/project/${project.id}?tab=paper` : '/projects')} className="min-h-11 rounded-md px-3 text-sm text-accent-foreground hover:bg-accent">Back to {project ? 'paper' : 'projects'}</button>
        </div>
      </div>
    );
  }

  const commentTaskUrl = (commentId: string) => {
    const task = tasks.find(item => item.paperSource?.sectionId === section.id && item.paperSource.commentId === commentId);
    return task ? `/project/${project.id}?tab=tasks&task=${task.id}` : undefined;
  };
  const savePaperTask = async (draft: PaperTaskDraft) => {
    const member = project.members.find(item => item.name === draft.assignee);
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

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <header className="flex min-h-14 shrink-0 items-center gap-1 border-b border-border bg-card px-2 py-1 sm:gap-2 sm:px-4">
        <button
          onClick={() => navigate(`/project/${project.id}?tab=paper`)}
          className={toolClass}
          aria-label="Back to paper versions" title="Back to paper versions"
        >
          <ArrowLeft className="size-4" />
        </button>
        <div className="min-w-0 flex-1 px-1">
          <p className="hidden truncate text-sm text-muted-foreground sm:block">{project.title}</p>
          <h1 className="truncate text-base font-semibold leading-tight text-foreground">{section.title}</h1>
        </div>
        <button type="button" data-paper-task-trigger onClick={() => setTaskDraft({ sectionKey })}
          className={`${toolClass} bg-accent text-accent-foreground`} aria-label="Add task for this paper section" title="Add task">
          <ListPlus className="size-4" aria-hidden="true" />
          <span className="hidden md:inline">Add task</span>
        </button>
        <button
          onClick={() => wide ? setNavOpen(open => !open) : setCompactPane(pane => pane === 'sections' ? 'document' : 'sections')}
          className={toolClass} aria-controls="paper-sections" aria-expanded={sectionsVisible}
          aria-label={sectionsVisible ? 'Hide sections' : 'Show sections'} title="Sections"
        >
          <PanelLeft className="size-4" />
          <span className="hidden sm:inline">Sections</span>
        </button>
        <button
          onClick={() => wide ? setCommentsOpen(open => !open) : setCompactPane(pane => pane === 'comments' ? 'document' : 'comments')}
          className={toolClass} aria-controls="paper-comments" aria-expanded={commentsVisible}
          aria-label={`${commentsVisible ? 'Hide' : 'Show'} comments (${unresolved} open)`} title="Comments"
        >
          <MessageSquare className="size-4" />
          <span className="hidden sm:inline">Comments</span>
        </button>
      </header>

      {/* ── Body: three panels ── */}
      <div className="flex-1 flex overflow-hidden">

        {/* Left — Section navigator */}
          <aside id="paper-sections" hidden={!sectionsVisible} className={`min-w-0 shrink-0 overflow-hidden border-r border-border bg-card ${wide ? 'w-56' : 'w-full'}`}>
            <SectionNav
              sections={sections}
              currentId={section.id}
              projectId={project.id}
              onNavigate={() => { if (!wide) setCompactPane('document'); }}
            />
          </aside>

        {/* Center — Document */}
        <main hidden={!documentVisible} className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto">
          <div className="mx-auto w-full max-w-6xl px-2 py-4 sm:px-6">
            {section.versions.length > 1 && currentVersion && <label className="mb-4 flex flex-wrap items-center gap-2 text-sm font-semibold">
              Paper version
              <select value={currentVersion.versionNumber} onChange={event => setVersionChoice({ sectionKey, versionNumber: Number(event.target.value) })}
                className="min-h-11 max-w-full rounded-lg border border-input bg-input-background px-3 text-sm">
                {section.versions.map((version, index) => <option key={version.versionNumber} value={version.versionNumber}>{paperVersionLabel(version)}{index === 0 ? ' (current)' : ''}</option>)}
              </select>
            </label>}

            {/* Empty section */}
            {!currentVersion && (
              <div className="text-center py-20">
                <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center mx-auto mb-4">
                  <FileText className="w-5 h-5 text-gray-300" />
                </div>
                <p className="font-medium text-gray-600 mb-1">No version yet</p>
                <p className="text-sm text-gray-400 mb-6">Upload a file or add a link to start working on this section.</p>
                <button
                  onClick={() => navigate(`/project/${project.id}?tab=paper`)}
                  className="min-h-11 rounded-xl border border-input px-4 py-2 text-sm font-medium text-accent-foreground hover:bg-accent"
                >
                  Go to Paper tab to upload
                </button>
              </div>
            )}

            {/* External link */}
            {currentVersion && isExternal && <ExternalSectionView version={currentVersion} />}

            {currentVersion && !isExternal && (
              <UploadedSectionView key={`${sectionKey}:${currentVersion.versionNumber}:${currentVersion.fileId ?? ''}`} version={currentVersion} />
            )}

            {/* Prev / Next nav */}
            {(prevSection || nextSection) && (
              <nav aria-label="Adjacent paper sections" className="mt-8 grid grid-cols-1 gap-2 border-t border-border pt-6 sm:grid-cols-2">
                {prevSection ? (
                  <button
                    onClick={() => navigate(`/project/${project.id}/paper/${prevSection.id}`)}
                    className="flex min-h-11 items-center gap-2 rounded-md p-2 text-sm text-foreground hover:bg-muted"
                  >
                    <ChevronLeft className="size-4 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 wrap-anywhere text-left">{prevSection.title}</span>
                  </button>
                ) : <div className="hidden sm:block" />}
                {nextSection ? (
                  <button
                    onClick={() => navigate(`/project/${project.id}/paper/${nextSection.id}`)}
                    className="flex min-h-11 items-center justify-end gap-2 rounded-md p-2 text-sm text-foreground hover:bg-muted"
                  >
                    <span className="min-w-0 wrap-anywhere text-right">{nextSection.title}</span>
                    <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
                  </button>
                ) : <div />}
              </nav>
            )}
          </div>
        </main>

        {/* Right — Comments */}
        <aside id="paper-comments" aria-label="Section comments" hidden={!commentsVisible} className={`min-w-0 shrink-0 overflow-hidden border-l border-border bg-card ${wide ? 'w-72' : 'w-full'}`}>
          <CommentsPanel
            key={threadKey}
            threads={threads}
            activeId={activeThreadId}
            onSelect={setActiveThreadId}
            onResolve={handleResolve}
            onAddReply={handleAddReply}
            onAddComment={handleAddComment}
            members={project.members}
            onMakeTask={thread => setTaskDraft({ sectionKey, thread })}
            taskUrl={commentTaskUrl}
          />
        </aside>
      </div>
      {taskDraft?.sectionKey === sectionKey && <PaperTaskDialog
        section={section.title}
        members={project.members}
        defaults={taskDraft.thread ? {
          title: taskDraft.thread.text.replace(/\s+/g, ' ').trim().slice(0, 140),
          description: taskDraft.thread.text.slice(0, 4000),
        } : undefined}
        onClose={() => setTaskDraft(undefined)}
        onSave={savePaperTask}
      />}
    </div>
  );
}
