import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router';
import {
  ArrowLeft, ChevronRight, ChevronLeft, ExternalLink, MessageSquare,
  CheckCircle2, Plus, Send, FileText, Link2, X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useProjects } from '../context/ProjectsContext';
import { PaperSection, PaperVersion } from '../data/paper';
import { usePaperComments, usePaperSections } from '../context/AppStore';
import { useCurrentUser } from '../context/CurrentUser';
import type { DocParagraph } from '../data/documentContent';
import type { CommentThread, CommentReply } from '../data/comments';
import { getFileUrl, safeWebUrl } from '../utils/api';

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
  onClose,
}: {
  sections: PaperSection[];
  currentId: string;
  projectId: number;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const SHORT: Record<string, string> = {
    'Research Proposal': 'Proposal',
    'Chapter 1 — Introduction': 'Ch. 1',
    'Chapter 2 — Review of Literature': 'Ch. 2',
    'Chapter 3 — Methodology': 'Ch. 3',
    'Chapter 4 — Results & Discussion': 'Ch. 4',
    'Chapter 5 — Conclusions': 'Ch. 5',
    'References': 'References',
    'Appendices': 'Appendices',
    'Final Manuscript': 'Final',
  };

  return (
    <nav className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest">Sections</p>
        <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600 transition-colors lg:hidden">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto py-2">
        {sections.map((s, i) => {
          const isCurrent = s.id === currentId;
          const filled = s.versions.length > 0;
          return (
            <button
              key={s.id}
              onClick={() => navigate(`/project/${projectId}/paper/${s.id}`)}
              className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-left transition-colors ${
                isCurrent ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full flex-none ${
                filled ? 'bg-blue-400' : 'bg-gray-200'
              }`} />
              <span className={`text-xs ${isCurrent ? 'font-semibold' : 'font-medium'} truncate`}>
                {SHORT[s.title] ?? s.title}
              </span>
              {filled && (
                <span className="ml-auto text-[9px] text-gray-400 flex-none">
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
}: {
  thread: CommentThread;
  isActive: boolean;
  onSelect: () => void;
  onResolve: (id: string) => void;
  onAddReply: (id: string, text: string) => void;
}) {
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState('');

  const handleReply = () => {
    if (!replyText.trim()) return;
    onAddReply(thread.id, replyText.trim());
    setReplyText('');
    setReplyOpen(false);
  };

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

        <p className="text-xs text-gray-700 leading-relaxed">{thread.text}</p>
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
                  <p className="text-[11px] text-gray-600 leading-relaxed mt-0.5">{reply.text}</p>
                  <p className="text-[9px] text-gray-400 mt-0.5">{reply.timestamp}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Reply toggle */}
        {!thread.resolved && (
          <button
            onClick={e => { e.stopPropagation(); setReplyOpen(p => !p); }}
            className="mt-2 text-[10px] text-blue-600 hover:text-blue-700 transition-colors"
          >
            {replyOpen ? 'Cancel' : `Reply${thread.replies.length > 0 ? ` (${thread.replies.length})` : ''}`}
          </button>
        )}
      </div>

      {/* Reply form */}
      {replyOpen && !thread.resolved && (
        <div className="px-3 pb-3 border-t border-gray-100 pt-2" onClick={e => e.stopPropagation()}>
          <textarea
            value={replyText}
            onChange={e => setReplyText(e.target.value)}
            placeholder="Write a reply…"
            rows={2}
            className="w-full text-xs border border-gray-200 rounded-lg p-2 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50"
            autoFocus
          />
          <button
            onClick={handleReply}
            disabled={!replyText.trim()}
            className="mt-1.5 flex items-center gap-1 text-[10px] font-medium text-white bg-blue-600 px-2.5 py-1.5 rounded-lg hover:bg-blue-700 disabled:opacity-40 transition-colors"
          >
            <Send className="w-2.5 h-2.5" /> Send
          </button>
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
}: {
  threads: CommentThread[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onResolve: (id: string) => void;
  onAddReply: (threadId: string, text: string) => void;
  onAddComment: (text: string) => void;
}) {
  const [newText, setNewText] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const activeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeId && activeRef.current) {
      activeRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeId]);

  const open = threads.filter(t => !t.resolved);
  const resolved = threads.filter(t => t.resolved);

  const handleAdd = () => {
    if (!newText.trim()) return;
    onAddComment(newText.trim());
    setNewText('');
    setIsAdding(false);
  };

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
          className="flex items-center gap-1 text-[10px] font-medium text-blue-600 hover:text-blue-700 transition-colors"
        >
          <Plus className="w-3 h-3" /> Add
        </button>
      </div>

      {/* Add comment form */}
      {isAdding && (
        <div className="px-3 py-3 border-b border-gray-100 flex-none bg-blue-50">
          <textarea
            value={newText}
            onChange={e => setNewText(e.target.value)}
            placeholder="Add a general comment on this section…"
            rows={3}
            className="w-full text-xs border border-gray-200 rounded-lg p-2.5 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            autoFocus
          />
          <div className="flex gap-2 mt-2">
            <button
              onClick={handleAdd}
              disabled={!newText.trim()}
              className="flex items-center gap-1 text-[10px] font-medium text-white bg-blue-600 px-3 py-1.5 rounded-lg hover:bg-blue-700 disabled:opacity-40 transition-colors"
            >
              <Send className="w-2.5 h-2.5" /> Post
            </button>
            <button
              onClick={() => { setIsAdding(false); setNewText(''); }}
              className="text-[10px] text-gray-500 hover:text-gray-700 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Thread list */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
        {threads.length === 0 && (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <MessageSquare className="w-8 h-8 text-gray-200 mb-3" />
            <p className="text-xs font-medium text-gray-400">No comments yet</p>
            <p className="text-[10px] text-gray-300 mt-1">Click highlighted text or use Add to comment.</p>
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

function ExternalSectionView({ url }: { url: string }) {
  const destination = safeWebUrl(url);
  const isGoogleDocs = url.includes('docs.google.com');
  const isOverleaf = url.includes('overleaf.com');
  const isNotion = url.includes('notion.so');

  const label = isGoogleDocs ? 'Google Docs' : isOverleaf ? 'Overleaf' : isNotion ? 'Notion' : 'External document';
  const desc = isGoogleDocs
    ? 'This section is being drafted in Google Docs. Click to open and edit.'
    : isOverleaf
      ? 'This section is being written in LaTeX via Overleaf. Click to open the project.'
      : 'This section is stored externally. Click to open the original.';

  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="w-16 h-16 rounded-2xl bg-indigo-50 flex items-center justify-center mb-5">
        <Link2 className="w-7 h-7 text-indigo-400" />
      </div>
      <p className="font-semibold text-gray-800 mb-1">{label}</p>
      <p className="text-sm text-gray-400 max-w-xs mb-6">{desc}</p>
      {destination ? <a
        href={destination}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl transition-colors"
      >
        Open Original <ExternalLink className="w-3.5 h-3.5" />
      </a> : <p className="text-sm text-gray-700">This link is unavailable. Add a new version with a valid link.</p>}
      <p className="text-[10px] text-gray-300 mt-3 font-mono truncate max-w-xs">{url}</p>
    </div>
  );
}

function UploadedSectionView({ version, title }: { version: PaperVersion; title: string }) {
  const { storagePath, url, fileType } = version;
  const [result, setResult] = useState<{ url: string | null; failed: boolean }>({ url: null, failed: false });
  const [attempt, setAttempt] = useState(0);
  const address = storagePath ? result.url : safeWebUrl(url);
  useEffect(() => {
    if (!storagePath) return;
    let active = true;
    setResult({ url: null, failed: false });
    getFileUrl(storagePath).then(
      link => { if (active) setResult({ url: link, failed: false }); },
      () => { if (active) setResult({ url: null, failed: true }); },
    );
    return () => { active = false; };
  }, [storagePath, attempt]);

  return (
    <article className="rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-5 py-3">
        <div>
          <h1 className="font-serif text-xl font-semibold text-gray-900">{title}</h1>
          <p className="text-sm text-gray-600">{fileType} · Version {version.versionNumber}</p>
        </div>
        {address && <a className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-blue-700 focus-visible:outline focus-visible:outline-2" href={address} target="_blank" rel="noopener noreferrer">Open file <ExternalLink className="size-4" /></a>}
      </div>
      {address && fileType === 'PDF' ? (
        <iframe title={`${title} PDF preview`} src={address} className="h-[68vh] min-h-80 w-full rounded-b-xl bg-gray-100" referrerPolicy="no-referrer" />
      ) : (
        <div className="p-5 text-sm text-gray-700" role="status">
          {address ? 'Open the file in your document viewer. In-app preview is available for PDFs.' : result.failed ? 'This file could not be opened.' : storagePath ? 'Loading document…' : 'This version has no accessible file. Upload a replacement from the Paper tab.'}
          {result.failed && <button className="ml-3 min-h-11 text-blue-700 underline" onClick={() => setAttempt(a => a + 1)}>Retry</button>}
        </div>
      )}
    </article>
  );
}

// ─── main ────────────────────────────────────────────────────────────────────

export function PaperWorkspace() {
  const { id, sectionId } = useParams<{ id: string; sectionId: string }>();
  const navigate = useNavigate();
  const { projects, status: projectStatus } = useProjects();
  const currentUser = useCurrentUser();

  const project = projects.find(p => p.id === Number(id));
  const [sections, , paperStatus] = usePaperSections(project?.id ?? 0);
  const section = sections.find(s => s.id === sectionId);
  const currentVersion = section?.versions[0];
  const isExternal = currentVersion?.type === 'link';

  const [commentsBySection, saveComments] = usePaperComments(id ?? '');
  const threadKey = sectionId ?? '';
  const threads = commentsBySection[threadKey] ?? [];
  const setThreads = (update: (previous: CommentThread[]) => CommentThread[]) =>
    saveComments(previous => ({ ...previous, [threadKey]: update(previous[threadKey] ?? []) }));
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [navOpen, setNavOpen] = useState(true);

  // Reset state when section changes
  useEffect(() => {
    setActiveThreadId(null);
  }, [id, sectionId]);

  const handleQuoteClick = useCallback((id: string) => {
    setActiveThreadId(prev => prev === id ? null : id);
  }, []);

  const handleResolve = (threadId: string) => {
    void setThreads(prev => prev.map(t => t.id === threadId ? { ...t, resolved: true } : t))
      .then(() => toast.success('Comment resolved')).catch(() => {});
  };

  const handleAddReply = (threadId: string, text: string) => {
    const reply: CommentReply = {
      id: `reply-${Date.now()}`,
      author: currentUser.name,
      initials: currentUser.initials,
      color: 'bg-indigo-100 text-indigo-700',
      text,
      timestamp: 'Just now',
    };
    setThreads(prev => prev.map(t =>
      t.id === threadId ? { ...t, replies: [...t.replies, reply] } : t
    ));
  };

  const handleAddComment = (text: string) => {
    const newThread: CommentThread = {
      id: `thread-${Date.now()}`,
      author: currentUser.name,
      initials: currentUser.initials,
      color: 'bg-indigo-100 text-indigo-700',
      text,
      timestamp: 'Just now',
      resolved: false,
      replies: [],
    };
    void setThreads(prev => [newThread, ...prev]).then(() => {
      setActiveThreadId(newThread.id);
      toast.success('Comment added');
    }).catch(() => {});
  };

  // Prev / next section
  const currentIdx = sections.findIndex(s => s.id === sectionId);
  const prevSection = currentIdx > 0 ? sections[currentIdx - 1] : null;
  const nextSection = currentIdx < sections.length - 1 ? sections[currentIdx + 1] : null;

  if (!project || !section || paperStatus !== 'ready') {
    return (
      <div className="flex min-h-[calc(100dvh-3.5rem)] items-center justify-center bg-gray-50">
        <div className="text-center">
          <p role="status" className="text-gray-600 mb-4">{projectStatus === 'loading' || paperStatus === 'loading' ? 'Loading section…' : projectStatus === 'error' || paperStatus === 'error' ? 'Section could not be loaded.' : 'Section not found.'}</p>
          <button onClick={() => navigate(-1)} className="text-sm text-blue-600 hover:underline">Go back</button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col overflow-hidden bg-gray-50">

      {/* ── Top bar ── */}
      <header className="flex-none bg-white border-b border-gray-200 px-4 py-2.5 flex items-center gap-3">
        {/* Back */}
        <button
          onClick={() => navigate(`/project/${project.id}?tab=paper`)}
          className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-gray-600 transition-colors flex-none"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Paper</span>
        </button>

        <span className="text-gray-200">/</span>

        {/* Breadcrumb */}
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <p className="text-sm text-gray-400 hidden sm:block truncate max-w-[120px]">{project.title.split(' ').slice(0, 3).join(' ')}</p>
          <ChevronRight className="w-3.5 h-3.5 text-gray-300 hidden sm:block flex-none" />
          <p className="text-sm font-semibold text-gray-800 truncate">{section.title}</p>
        </div>

        {/* Version badge */}
        {currentVersion && (
          <div className="flex-none flex items-center gap-2">
            <span className={`text-[10px] font-medium px-2 py-1 rounded-lg ${
              currentVersion.type === 'file'
                ? currentVersion.fileType === 'PDF' ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'
                : 'bg-indigo-50 text-indigo-600'
            }`}>
              {currentVersion.type === 'link' ? 'Link' : currentVersion.fileType} · v{currentVersion.versionNumber}
            </span>
            <span className="text-[10px] text-gray-400 hidden md:block">{currentVersion.uploadedAt}</span>
          </div>
        )}

        {/* Comment count */}
        <button
          onClick={() => setActiveThreadId(threads.find(t => !t.resolved)?.id ?? null)}
          className="flex-none flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-700 transition-colors"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{threads.filter(t => !t.resolved).length}</span>
        </button>

        {/* Nav toggle */}
        <button
          onClick={() => setNavOpen(p => !p)}
          className="flex-none p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          title="Toggle section navigator"
        >
          {navOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
      </header>

      {/* ── Body: three panels ── */}
      <div className="flex-1 flex overflow-hidden">

        {/* Left — Section navigator */}
        {navOpen && (
          <aside className="w-48 flex-none border-r border-gray-200 bg-white overflow-hidden flex flex-col hidden lg:flex">
            <SectionNav
              sections={sections}
              currentId={section.id}
              projectId={project.id}
              onClose={() => setNavOpen(false)}
            />
          </aside>
        )}

        {/* Center — Document */}
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-2xl mx-auto py-10 px-4 sm:px-8">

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
                  className="px-4 py-2 text-sm font-medium text-blue-600 border border-blue-200 rounded-xl hover:bg-blue-50 transition-colors"
                >
                  Go to Paper tab to upload
                </button>
              </div>
            )}

            {/* External link */}
            {currentVersion && isExternal && (
              <ExternalSectionView url={currentVersion.url} />
            )}

            {currentVersion && !isExternal && (
              <UploadedSectionView key={`${section.id}:${currentVersion.versionNumber}:${currentVersion.storagePath ?? currentVersion.url}`} version={currentVersion} title={section.title} />
            )}

            {/* Prev / Next nav */}
            {(prevSection || nextSection) && (
              <div className="flex items-center justify-between mt-8 pt-6 border-t border-gray-100">
                {prevSection ? (
                  <button
                    onClick={() => navigate(`/project/${project.id}/paper/${prevSection.id}`)}
                    className="flex items-center gap-2 text-sm text-gray-500 hover:text-blue-600 transition-colors group"
                  >
                    <ChevronLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
                    <span>{prevSection.title.length > 30 ? prevSection.title.slice(0, 28) + '…' : prevSection.title}</span>
                  </button>
                ) : <div />}
                {nextSection ? (
                  <button
                    onClick={() => navigate(`/project/${project.id}/paper/${nextSection.id}`)}
                    className="flex items-center gap-2 text-sm text-gray-500 hover:text-blue-600 transition-colors group"
                  >
                    <span>{nextSection.title.length > 30 ? nextSection.title.slice(0, 28) + '…' : nextSection.title}</span>
                    <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                ) : <div />}
              </div>
            )}
          </div>
        </main>

        {/* Right — Comments */}
        <aside className="w-72 flex-none border-l border-gray-200 bg-white overflow-hidden hidden md:flex flex-col">
          <CommentsPanel
            threads={threads}
            activeId={activeThreadId}
            onSelect={setActiveThreadId}
            onResolve={handleResolve}
            onAddReply={handleAddReply}
            onAddComment={handleAddComment}
          />
        </aside>
      </div>
    </div>
  );
}
