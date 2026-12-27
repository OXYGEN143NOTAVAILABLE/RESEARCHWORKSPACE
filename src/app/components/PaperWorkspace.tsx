import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router';
import {
  ArrowLeft, ChevronRight, ChevronLeft, ExternalLink, MessageSquare,
  CheckCircle2, Plus, Send, FileText, Link2, X, BookOpen,
} from 'lucide-react';
import { toast } from 'sonner';
import { projects } from '../data/projects';
import { paperByProject, PaperSection } from '../data/paper';
import { getDocContent, DocParagraph } from '../data/documentContent';
import { getComments, CommentThread, CommentReply } from '../data/comments';

// ─── text highlight renderer ─────────────────────────────────────────────────

function renderWithHighlights(
  text: string,
  quotes: Array<{ id: string; quote: string; active: boolean }>,
  onQuoteClick: (id: string) => void,
): React.ReactNode {
  if (quotes.length === 0) return text;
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
          className={`cursor-pointer rounded-sm px-0.5 transition-colors ${
            active
              ? 'bg-amber-200 text-amber-900'
              : 'bg-amber-100/80 text-amber-900 hover:bg-amber-200'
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

// ─── academic paper document renderer ────────────────────────────────────────

const SERIF = "'Lora', Georgia, 'Times New Roman', serif";

function AcademicDocumentBody({
  paragraphs,
  comments,
  activeThreadId,
  onQuoteClick,
  projectTitle,
  sectionIndex,
}: {
  paragraphs: DocParagraph[];
  comments: CommentThread[];
  activeThreadId: string | null;
  onQuoteClick: (id: string) => void;
  projectTitle: string;
  sectionIndex: number;
}) {
  const quotes = comments
    .filter(c => c.quote)
    .map(c => ({ id: c.id, quote: c.quote!, active: c.id === activeThreadId }));

  // Separate title block (h1 + first caption after h1) from body
  let titleIdx = paragraphs.findIndex(p => p.type === 'h1');
  const titlePara = titleIdx >= 0 ? paragraphs[titleIdx] : null;
  // Caption immediately after h1 = author/institution line
  const authorPara = titleIdx >= 0 && paragraphs[titleIdx + 1]?.type === 'caption'
    ? paragraphs[titleIdx + 1]
    : null;
  const bodyStart = titleIdx >= 0 ? (authorPara ? titleIdx + 2 : titleIdx + 1) : 0;
  const bodyParas = paragraphs.slice(bodyStart);

  return (
    <div style={{ fontFamily: SERIF }}>

      {/* ── Title block ── */}
      {titlePara && (
        <div className="mb-8 text-center">
          <h1 style={{ fontFamily: SERIF }} className="text-[22px] font-bold leading-[1.35] text-gray-900 mb-3">
            {titlePara.text}
          </h1>
          {authorPara && (
            <p className="text-[13px] text-gray-600 leading-relaxed" style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
              {authorPara.text}
            </p>
          )}
        </div>
      )}

      {/* ── Divider ── */}
      {titlePara && (
        <hr className="border-gray-300 mb-8" />
      )}

      {/* ── Body ── */}
      <div>
        {bodyParas.map(p => {
          const content = renderWithHighlights(p.text, quotes, onQuoteClick);

          if (p.type === 'h2') return (
            <h2
              key={p.id}
              style={{ fontFamily: SERIF }}
              className="text-[15px] font-bold text-gray-900 mt-9 mb-3 leading-snug"
            >
              {p.text}
            </h2>
          );

          if (p.type === 'h3') return (
            <h3
              key={p.id}
              style={{ fontFamily: SERIF }}
              className="text-[14px] font-semibold italic text-gray-800 mt-6 mb-2 leading-snug"
            >
              {p.text}
            </h3>
          );

          if (p.type === 'caption') return (
            <p
              key={p.id}
              style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
              className="text-[11px] italic text-gray-500 text-center my-3 px-4 leading-relaxed"
            >
              {p.text}
            </p>
          );

          if (p.type === 'figure') return (
            <div key={p.id} className="my-6 border border-gray-200 bg-gray-50 rounded flex items-center justify-center py-10">
              <p style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }} className="text-[11px] text-gray-400 text-center px-6">
                {p.text}
              </p>
            </div>
          );

          // 'body' — default
          return (
            <p
              key={p.id}
              style={{ fontFamily: SERIF, textAlign: 'justify', hyphens: 'auto' } as React.CSSProperties}
              className="text-[14px] text-gray-800 leading-[1.85] mb-4"
            >
              {content}
            </p>
          );
        })}
      </div>

      {/* ── Page number ── */}
      <div className="mt-16 pt-4 border-t border-gray-200 flex items-center justify-between">
        <span style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }} className="text-[10px] text-gray-400 truncate max-w-[60%]">
          {projectTitle}
        </span>
        <span style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }} className="text-[10px] text-gray-400">
          {sectionIndex + 1}
        </span>
      </div>
    </div>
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
        <div className="flex items-center gap-2">
          <BookOpen className="w-3.5 h-3.5 text-gray-400" />
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest">Sections</p>
        </div>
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
                isCurrent
                  ? 'bg-violet-50 text-violet-700'
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <span className="text-[9px] font-bold w-4 flex-none text-gray-300" style={{ fontFamily: "'Plus Jakarta Sans', system-ui" }}>
                {i + 1}
              </span>
              <span className={`text-xs ${isCurrent ? 'font-semibold' : 'font-medium'} truncate flex-1`}>
                {SHORT[s.title] ?? s.title}
              </span>
              {filled ? (
                <span className="w-1.5 h-1.5 rounded-full bg-violet-400 flex-none" />
              ) : (
                <span className="w-1.5 h-1.5 rounded-full bg-gray-200 flex-none" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

// ─── comment card ─────────────────────────────────────────────────────────────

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
          ? 'border-violet-300 shadow-sm bg-white'
          : thread.resolved
            ? 'border-gray-100 bg-gray-50 opacity-60 hover:opacity-80'
            : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm'
      }`}
    >
      <div className="p-3">
        {thread.quote && (
          <p className="text-[10px] text-amber-700 bg-amber-50 border-l-2 border-amber-300 pl-2 py-0.5 rounded-r mb-2 line-clamp-2">
            "{thread.quote}"
          </p>
        )}
        <div className="flex items-center gap-2 mb-1.5">
          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold flex-none ${thread.color}`}>
            {thread.initials}
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-xs font-semibold text-gray-800">{thread.author.split(' ')[0]}</span>
          </div>
          <div className="flex items-center gap-1 flex-none">
            {thread.resolved && <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />}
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
        {!thread.resolved && (
          <button
            onClick={e => { e.stopPropagation(); setReplyOpen(p => !p); }}
            className="mt-2 text-[10px] text-violet-600 hover:text-violet-700 transition-colors"
          >
            {replyOpen ? 'Cancel' : `Reply${thread.replies.length > 0 ? ` (${thread.replies.length})` : ''}`}
          </button>
        )}
      </div>
      {replyOpen && !thread.resolved && (
        <div className="px-3 pb-3 border-t border-gray-100 pt-2" onClick={e => e.stopPropagation()}>
          <textarea
            value={replyText}
            onChange={e => setReplyText(e.target.value)}
            placeholder="Write a reply…"
            rows={2}
            className="w-full text-xs border border-gray-200 rounded-lg p-2 resize-none focus:outline-none focus:ring-2 focus:ring-violet-400 bg-gray-50"
            autoFocus
          />
          <button
            onClick={handleReply}
            disabled={!replyText.trim()}
            className="mt-1.5 flex items-center gap-1 text-[10px] font-medium text-white bg-violet-600 px-2.5 py-1.5 rounded-lg hover:bg-violet-700 disabled:opacity-40 transition-colors"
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
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 flex-none">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-3.5 h-3.5 text-gray-400" />
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest">Comments</p>
          {open.length > 0 && (
            <span className="text-[9px] font-bold bg-violet-100 text-violet-600 px-1.5 py-0.5 rounded-full">
              {open.length}
            </span>
          )}
        </div>
        <button
          onClick={() => setIsAdding(p => !p)}
          className="flex items-center gap-1 text-[10px] font-medium text-violet-600 hover:text-violet-700 transition-colors"
        >
          <Plus className="w-3 h-3" /> Add
        </button>
      </div>
      {isAdding && (
        <div className="px-3 py-3 border-b border-gray-100 flex-none bg-violet-50">
          <textarea
            value={newText}
            onChange={e => setNewText(e.target.value)}
            placeholder="Add a general comment on this section…"
            rows={3}
            className="w-full text-xs border border-gray-200 rounded-lg p-2.5 resize-none focus:outline-none focus:ring-2 focus:ring-violet-400 bg-white"
            autoFocus
          />
          <div className="flex gap-2 mt-2">
            <button
              onClick={handleAdd}
              disabled={!newText.trim()}
              className="flex items-center gap-1 text-[10px] font-medium text-white bg-violet-600 px-3 py-1.5 rounded-lg hover:bg-violet-700 disabled:opacity-40 transition-colors"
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
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
        {threads.length === 0 && (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <MessageSquare className="w-8 h-8 text-gray-200 mb-3" />
            <p className="text-xs font-medium text-gray-400">No comments yet</p>
            <p className="text-[10px] text-gray-300 mt-1">Highlight text in the paper or use Add to comment.</p>
          </div>
        )}
        {open.map(t => (
          <div key={t.id} ref={t.id === activeId ? activeRef : undefined}>
            <CommentCard thread={t} isActive={t.id === activeId} onSelect={() => onSelect(t.id)} onResolve={onResolve} onAddReply={onAddReply} />
          </div>
        ))}
        {resolved.length > 0 && (
          <>
            <p className="text-[9px] font-semibold text-gray-300 uppercase tracking-widest pt-2">Resolved</p>
            {resolved.map(t => (
              <div key={t.id} ref={t.id === activeId ? activeRef : undefined}>
                <CommentCard thread={t} isActive={t.id === activeId} onSelect={() => onSelect(t.id)} onResolve={onResolve} onAddReply={onAddReply} />
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

// ─── external link view ───────────────────────────────────────────────────────

function ExternalSectionView({ url }: { url: string }) {
  const isGoogleDocs = url.includes('docs.google.com');
  const isOverleaf = url.includes('overleaf.com');
  const isNotion = url.includes('notion.so');
  const label = isGoogleDocs ? 'Google Docs' : isOverleaf ? 'Overleaf' : isNotion ? 'Notion' : 'External document';
  const desc = isGoogleDocs
    ? 'This section is being drafted in Google Docs.'
    : isOverleaf
      ? 'This section is being written in LaTeX via Overleaf.'
      : 'This section is stored externally.';

  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="w-16 h-16 rounded-2xl bg-violet-50 flex items-center justify-center mb-5">
        <Link2 className="w-7 h-7 text-violet-400" />
      </div>
      <p className="font-semibold text-gray-800 mb-1">{label}</p>
      <p className="text-sm text-gray-400 max-w-xs mb-6">{desc}</p>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-2 px-5 py-2.5 bg-violet-600 hover:bg-violet-700 text-white text-sm font-medium rounded-xl transition-colors"
      >
        Open Original <ExternalLink className="w-3.5 h-3.5" />
      </a>
      <p className="text-[10px] text-gray-300 mt-3 font-mono truncate max-w-xs">{url}</p>
    </div>
  );
}

// ─── main ────────────────────────────────────────────────────────────────────

export function PaperWorkspace() {
  const { id, sectionId } = useParams<{ id: string; sectionId: string }>();
  const navigate = useNavigate();

  const project = projects.find(p => p.id === Number(id));
  const sections = project ? (paperByProject[project.id] ?? []) : [];
  const section = sections.find(s => s.id === sectionId);
  const currentVersion = section?.versions[0];
  const isExternal = currentVersion?.type === 'link';

  const docContent = project && section
    ? getDocContent(project.id, section.id, section.title, project.field)
    : null;

  const [threads, setThreads] = useState<CommentThread[]>(() =>
    project && section ? getComments(project.id, section.id) : []
  );
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [navOpen, setNavOpen] = useState(true);

  useEffect(() => {
    if (project && section) {
      setThreads(getComments(project.id, section.id));
      setActiveThreadId(null);
    }
  }, [sectionId]);

  const handleQuoteClick = useCallback((id: string) => {
    setActiveThreadId(prev => prev === id ? null : id);
  }, []);

  const handleResolve = (threadId: string) => {
    setThreads(prev => prev.map(t => t.id === threadId ? { ...t, resolved: true } : t));
    toast.success('Comment resolved');
  };

  const handleAddReply = (threadId: string, text: string) => {
    const reply: CommentReply = {
      id: `reply-${Date.now()}`,
      author: 'Maria Santos',
      initials: 'MS',
      color: 'bg-violet-100 text-violet-700',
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
      author: 'Maria Santos',
      initials: 'MS',
      color: 'bg-violet-100 text-violet-700',
      text,
      timestamp: 'Just now',
      resolved: false,
      replies: [],
    };
    setThreads(prev => [newThread, ...prev]);
    setActiveThreadId(newThread.id);
    toast.success('Comment added');
  };

  const currentIdx = sections.findIndex(s => s.id === sectionId);
  const prevSection = currentIdx > 0 ? sections[currentIdx - 1] : null;
  const nextSection = currentIdx < sections.length - 1 ? sections[currentIdx + 1] : null;

  if (!project || !section) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <p className="text-gray-500 mb-4">Section not found.</p>
          <button onClick={() => navigate(-1)} className="text-sm text-violet-600 hover:underline">Go back</button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-stone-100 overflow-hidden">

      {/* ── Top bar ── */}
      <header className="flex-none bg-white border-b border-gray-200 px-4 py-2.5 flex items-center gap-3">
        <button
          onClick={() => navigate(`/project/${project.id}?tab=paper`)}
          className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-gray-600 transition-colors flex-none"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Paper</span>
        </button>

        <span className="text-gray-200">/</span>

        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <p className="text-sm text-gray-400 hidden sm:block truncate max-w-[120px]">
            {project.title.split(' ').slice(0, 3).join(' ')}
          </p>
          <ChevronRight className="w-3.5 h-3.5 text-gray-300 hidden sm:block flex-none" />
          <p className="text-sm font-semibold text-gray-800 truncate">{section.title}</p>
        </div>

        {currentVersion && (
          <div className="flex-none flex items-center gap-2">
            <span className={`text-[10px] font-medium px-2 py-1 rounded-lg ${
              currentVersion.type === 'link'
                ? 'bg-violet-50 text-violet-600'
                : currentVersion.fileType === 'PDF'
                  ? 'bg-red-50 text-red-600'
                  : 'bg-blue-50 text-blue-600'
            }`}>
              {currentVersion.type === 'link' ? 'Link' : currentVersion.fileType} · v{currentVersion.versionNumber}
            </span>
            <span className="text-[10px] text-gray-400 hidden md:block">{currentVersion.uploadedAt}</span>
          </div>
        )}

        <button
          onClick={() => setActiveThreadId(threads.find(t => !t.resolved)?.id ?? null)}
          className="flex-none flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-700 transition-colors"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{threads.filter(t => !t.resolved).length}</span>
        </button>

        <button
          onClick={() => setNavOpen(p => !p)}
          className="flex-none p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          title="Toggle section navigator"
        >
          {navOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
      </header>

      {/* ── Body ── */}
      <div className="flex-1 flex overflow-hidden">

        {/* Left — section navigator */}
        {navOpen && (
          <aside className="w-48 flex-none border-r border-gray-200 bg-white overflow-hidden hidden lg:flex flex-col">
            <SectionNav
              sections={sections}
              currentId={section.id}
              projectId={project.id}
              onClose={() => setNavOpen(false)}
            />
          </aside>
        )}

        {/* Center — paper page */}
        <main className="flex-1 overflow-y-auto bg-stone-100">
          <div className="py-10 px-4 min-h-full">

            {/* Empty section */}
            {!currentVersion && (
              <div className="bg-white shadow-[0_2px_16px_rgba(0,0,0,0.10)] mx-auto max-w-[700px] px-16 py-24 text-center">
                <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center mx-auto mb-4">
                  <FileText className="w-5 h-5 text-gray-300" />
                </div>
                <p className="font-medium text-gray-600 mb-1">No version yet</p>
                <p className="text-sm text-gray-400 mb-6">Upload a file or add a link to start working on this section.</p>
                <button
                  onClick={() => navigate(`/project/${project.id}?tab=paper`)}
                  className="px-4 py-2 text-sm font-medium text-violet-600 border border-violet-200 rounded-xl hover:bg-violet-50 transition-colors"
                >
                  Go to Paper tab to upload
                </button>
              </div>
            )}

            {/* External link */}
            {currentVersion && isExternal && (
              <div className="bg-white shadow-[0_2px_16px_rgba(0,0,0,0.10)] mx-auto max-w-[700px] px-16 py-12">
                <ExternalSectionView url={currentVersion.url} />
              </div>
            )}

            {/* Academic paper document */}
            {currentVersion && !isExternal && docContent && (
              <div className="bg-white shadow-[0_2px_20px_rgba(0,0,0,0.12)] mx-auto max-w-[700px] relative"
                   style={{ padding: '88px 80px 72px' }}>
                {/* Running header */}
                <div className="absolute top-8 left-20 right-20 flex justify-between items-center pb-2 border-b border-gray-200">
                  <span className="text-[10px] text-gray-400 truncate max-w-[55%]"
                        style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
                    {project.title.split(':')[0]}
                  </span>
                  <span className="text-[10px] text-gray-400 flex-none"
                        style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
                    {section.title}
                  </span>
                </div>

                <AcademicDocumentBody
                  paragraphs={docContent}
                  comments={threads}
                  activeThreadId={activeThreadId}
                  onQuoteClick={handleQuoteClick}
                  projectTitle={project.title}
                  sectionIndex={currentIdx}
                />
              </div>
            )}

            {/* File but no preview */}
            {currentVersion && !isExternal && !docContent && (
              <div className="bg-white shadow-[0_2px_16px_rgba(0,0,0,0.10)] mx-auto max-w-[700px] px-16 py-24 text-center">
                <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center mx-auto mb-4">
                  <FileText className="w-5 h-5 text-gray-400" />
                </div>
                <p className="font-medium text-gray-700 mb-1">{currentVersion.fileType} document</p>
                <p className="text-sm text-gray-400 mb-2">{section.title} · v{currentVersion.versionNumber}</p>
                <p className="text-xs text-gray-400">Preview not available for uploaded files in this demo.</p>
              </div>
            )}

            {/* Prev / Next navigation */}
            {(prevSection || nextSection) && (
              <div className="mx-auto max-w-[700px] flex items-center justify-between mt-6">
                {prevSection ? (
                  <button
                    onClick={() => navigate(`/project/${project.id}/paper/${prevSection.id}`)}
                    className="flex items-center gap-2 text-sm text-gray-500 hover:text-violet-600 transition-colors group"
                  >
                    <ChevronLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
                    <span>{prevSection.title.length > 30 ? prevSection.title.slice(0, 28) + '…' : prevSection.title}</span>
                  </button>
                ) : <div />}
                {nextSection ? (
                  <button
                    onClick={() => navigate(`/project/${project.id}/paper/${nextSection.id}`)}
                    className="flex items-center gap-2 text-sm text-gray-500 hover:text-violet-600 transition-colors group"
                  >
                    <span>{nextSection.title.length > 30 ? nextSection.title.slice(0, 28) + '…' : nextSection.title}</span>
                    <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                ) : <div />}
              </div>
            )}

          </div>
        </main>

        {/* Right — comments */}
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
