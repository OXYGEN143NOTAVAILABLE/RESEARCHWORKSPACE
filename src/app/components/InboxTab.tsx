import React, { useState, useRef } from 'react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import {
  FileText, Link2, Paperclip, Bookmark, Tag, Trash2,
  MoreHorizontal, ExternalLink, ChevronRight, X,
  Lightbulb, Search, StickyNote, BookmarkCheck,
} from 'lucide-react';
import { InboxItem, InboxItemType } from '../data/inbox';
import { useInboxItems, useResources, useTasks } from '../context/AppStore';
import { useCurrentUser } from '../context/CurrentUser';
import { recordActivity, safeWebUrl } from '../utils/api';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from './ui/dropdown-menu';

// ─── helpers ─────────────────────────────────────────────────────────────────

function extractDomain(url: string) {
  try { return new URL(url).hostname.replace('www.', ''); } catch { return url; }
}

function timeAgo(dateStr: string) {
  return dateStr;
}

// ─── quick-add bar ────────────────────────────────────────────────────────────

function QuickAddBar({ onAdd }: { onAdd: (item: InboxItem) => Promise<void> }) {
  const [mode, setMode] = useState<InboxItemType>('note');
  const [noteText, setNoteText] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkWhy, setLinkWhy] = useState('');
  const [fileWhy, setFileWhy] = useState('');
  const [focused, setFocused] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const saving = useRef(false);

  async function save(item: InboxItem, onSaved: () => void) {
    if (saving.current) return;
    saving.current = true;
    try {
      await onAdd(item);
      onSaved();
    } catch {
      // The workspace store reports the failure; leave form input in place.
    } finally {
      saving.current = false;
    }
  }

  const modes: Array<{ key: InboxItemType; label: string; icon: React.ReactNode }> = [
    { key: 'note', label: 'Note',  icon: <StickyNote className="w-3.5 h-3.5" /> },
    { key: 'link', label: 'Link',  icon: <Link2 className="w-3.5 h-3.5" /> },
    { key: 'file', label: 'File',  icon: <Paperclip className="w-3.5 h-3.5" /> },
  ];

  const handleSaveNote = () => {
    if (!noteText.trim()) return;
    const lines = noteText.trim().split('\n');
    const hasTitle = lines.length > 1;
    void save({
      id: `i-${Date.now()}`,
      type: 'note',
      title: hasTitle ? lines[0] : undefined,
      content: hasTitle ? lines.slice(1).join('\n').trim() : noteText.trim(),
      tags: [],
      bookmarked: false,
      createdAt: 'Just now',
    }, () => { setNoteText(''); textareaRef.current?.focus(); });
  };

  const handleSaveLink = () => {
    if (!linkUrl.trim()) return;
    const url = safeWebUrl(linkUrl);
    if (!url) { toast.error('Enter a valid HTTP or HTTPS link.'); return; }
    const domain = extractDomain(url);
    void save({
      id: `i-${Date.now()}`,
      type: 'link',
      title: linkTitle.trim() || domain,
      url,
      domain,
      content: linkWhy.trim() || undefined,
      tags: [],
      bookmarked: false,
      createdAt: 'Just now',
    }, () => { setLinkUrl(''); setLinkTitle(''); setLinkWhy(''); });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toUpperCase() ?? 'FILE';
    const input = e.currentTarget;
    void save({
      id: `i-${Date.now()}`,
      type: 'file',
      fileName: file.name,
      fileType: ext,
      title: file.name.replace(/\.[^/.]+$/, ''),
      content: fileWhy.trim() || undefined,
      tags: [],
      bookmarked: false,
      createdAt: 'Just now',
    }, () => { input.value = ''; setFileWhy(''); });
  };

  return (
    <div className={`bg-white border rounded-2xl transition-all overflow-hidden ${focused ? 'border-blue-300 shadow-sm' : 'border-gray-200'}`}>
      {/* Mode tabs */}
      <div className="flex items-center gap-0 border-b border-gray-100 px-3 pt-2.5 pb-0">
        {modes.map(m => (
          <button
            key={m.key}
            onClick={() => { setMode(m.key); if (m.key === 'note') setTimeout(() => textareaRef.current?.focus(), 50); }}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-t-lg border-b-2 transition-colors whitespace-nowrap ${
              mode === m.key
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-400 hover:text-gray-600'
            }`}
          >
            {m.icon}{m.label}
          </button>
        ))}
      </div>

      {/* Input area */}
      <div className="p-3">
        {mode === 'note' && (
          <div>
            <textarea
              ref={textareaRef}
              value={noteText}
              onChange={e => setNoteText(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); handleSaveNote(); }}}
              placeholder={"What's on your mind? First line becomes the title if you write multiple lines.\nPress ⌘ Enter to save."}
              rows={3}
              className="w-full text-sm text-gray-800 placeholder:text-gray-400 resize-none focus:outline-none leading-relaxed"
            />
            <div className="flex items-center justify-between mt-2">
              <p className="text-[10px] text-gray-400">No category required · save now, organize later</p>
              <button
                onClick={handleSaveNote}
                disabled={!noteText.trim()}
                className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-40 rounded-lg transition-colors"
              >
                Save
              </button>
            </div>
          </div>
        )}

        {mode === 'link' && (
          <div className="space-y-2">
            <input
              type="url"
              value={linkUrl}
              onChange={e => setLinkUrl(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onKeyDown={e => e.key === 'Enter' && handleSaveLink()}
              placeholder="Paste a URL…"
              className="w-full text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none"
              autoFocus
            />
            {linkUrl && (
              <>
                <input
                  type="text"
                  value={linkTitle}
                  onChange={e => setLinkTitle(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleSaveLink()}
                  placeholder="Title (optional)"
                  className="w-full text-xs text-gray-600 placeholder:text-gray-400 focus:outline-none border-t border-gray-100 pt-2"
                />
                <input
                  type="text"
                  value={linkWhy}
                  onChange={e => setLinkWhy(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleSaveLink()}
                  placeholder="Why is this relevant? (optional)"
                  className="w-full text-xs text-gray-500 placeholder:text-gray-400 focus:outline-none border-t border-gray-100 pt-2 italic"
                />
              </>
            )}
            <div className="flex items-center justify-between pt-1">
              <p className="text-[10px] text-gray-400">Title and category can be added later</p>
              <button
                onClick={handleSaveLink}
                disabled={!linkUrl.trim()}
                className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-40 rounded-lg transition-colors"
              >
                Save
              </button>
            </div>
          </div>
        )}

        {mode === 'file' && (
          <div className="space-y-2">
            <label className="flex flex-col items-center justify-center py-5 border-2 border-dashed border-gray-200 rounded-xl cursor-pointer hover:border-blue-300 hover:bg-blue-50 transition-colors group">
              <Paperclip className="w-5 h-5 text-gray-300 group-hover:text-blue-400 mb-2 transition-colors" />
              <p className="text-sm font-medium text-gray-500 group-hover:text-blue-600">Click to upload a file</p>
              <p className="text-[10px] text-gray-400 mt-0.5">PDF, DOCX, XLSX, images, anything</p>
              <input type="file" className="hidden" onChange={handleFileChange} />
            </label>
            <input
              type="text"
              value={fileWhy}
              onChange={e => setFileWhy(e.target.value)}
              placeholder="Why is this relevant? (optional)"
              className="w-full text-xs text-gray-500 placeholder:text-gray-400 focus:outline-none border-t border-gray-100 pt-2 italic"
            />
          </div>
        )}
      </div>
    </div>
  );
}

// ─── item card ────────────────────────────────────────────────────────────────

const fileTypeBg: Record<string, string> = {
  PDF: 'bg-red-50 text-red-600', DOCX: 'bg-blue-50 text-blue-600',
  XLSX: 'bg-green-50 text-green-600', PPTX: 'bg-orange-50 text-orange-600',
};

function InboxCard({
  item,
  onBookmark,
  onTag,
  onDelete,
  onDismissSuggestion,
  onPromote,
}: {
  item: InboxItem;
  onBookmark: (id: string) => void;
  onTag: (id: string, tag: string) => Promise<void>;
  onDelete: (id: string) => void;
  onDismissSuggestion: (id: string) => void;
  onPromote: (id: string, destination: string) => void;
}) {
  const [tagging, setTagging] = useState(false);
  const [tag, setTag] = useState('');
  const [savingTag, setSavingTag] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const tagInput = useRef<HTMLInputElement>(null);

  function closeTag() {
    setTagging(false);
    setTag('');
    menuTrigger.current?.focus();
  }

  async function submitTag(event: React.FormEvent) {
    event.preventDefault();
    if (savingTag || !tag.trim()) return;
    setSavingTag(true);
    try { await onTag(item.id, tag.trim().toLowerCase()); closeTag(); }
    catch { /* Keep the tag to retry. */ }
    finally { setSavingTag(false); }
  }

  const borderColor = item.type === 'note'
    ? 'border-amber-100 hover:border-amber-200'
    : item.type === 'link'
      ? 'border-indigo-100 hover:border-indigo-200'
      : 'border-gray-200 hover:border-gray-300';

  const headerBg = item.type === 'note'
    ? 'bg-amber-50'
    : item.type === 'link'
      ? 'bg-indigo-50'
      : 'bg-gray-50';

  const typeIcon = item.type === 'note'
    ? <StickyNote className="w-3.5 h-3.5 text-amber-500" />
    : item.type === 'link'
      ? <Link2 className="w-3.5 h-3.5 text-indigo-500" />
      : <Paperclip className="w-3.5 h-3.5 text-gray-500" />;

  const typeLabel = item.type === 'note' ? 'Note' : item.type === 'link' ? 'Link' : 'File';

  const menuActions = [
    { label: 'Move to Resources', icon: <FileText className="size-4" />, onClick: () => onPromote(item.id, 'resources') },
    { label: 'Add to Your Paper', icon: <FileText className="size-4" />, onClick: () => onPromote(item.id, 'paper') },
    { label: 'Attach to Task', icon: <ChevronRight className="size-4" />, onClick: () => onPromote(item.id, 'task') },
    { label: item.bookmarked ? 'Remove bookmark' : 'Bookmark', icon: <Bookmark className="size-4" />, onClick: () => onBookmark(item.id) },
    { label: 'Add tag', icon: <Tag className="size-4" />, onClick: () => { setTagging(true); requestAnimationFrame(() => tagInput.current?.focus()); } },
  ];

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.18 }}
      className={`bg-white border rounded-2xl overflow-hidden transition-colors ${borderColor}`}
    >
      {/* Card header */}
      <div className={`flex items-center justify-between px-4 py-2.5 ${headerBg}`}>
        <div className="flex items-center gap-2">
          {typeIcon}
          <span className="text-[11px] font-semibold text-gray-500">{typeLabel}</span>
          {item.fileType && (
            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${fileTypeBg[item.fileType] ?? 'bg-gray-100 text-gray-500'}`}>
              {item.fileType}
            </span>
          )}
          {item.bookmarked && <BookmarkCheck className="w-3 h-3 text-amber-500" />}
        </div>
        <div className="flex items-center gap-1">
          <span className="text-[10px] text-gray-400">{timeAgo(item.createdAt)}</span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button ref={menuTrigger} type="button" aria-label={`Actions for ${item.title || typeLabel.toLowerCase()}`} className="grid size-11 place-items-center rounded-lg text-foreground hover:bg-muted"><MoreHorizontal className="size-4" aria-hidden="true" /></button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" onCloseAutoFocus={event => { if (tagging) { event.preventDefault(); tagInput.current?.focus(); } }}>
              {menuActions.map(action => <DropdownMenuItem key={action.label} onSelect={action.onClick} className="min-h-11">{action.icon}{action.label}</DropdownMenuItem>)}
              <DropdownMenuSeparator />
              <DropdownMenuItem className="min-h-11" variant="destructive" onSelect={() => onDelete(item.id)}><Trash2 className="size-4" /> Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Card body */}
      <div className="px-4 py-3">
        {tagging && <form onSubmit={submitTag} className="mb-3 flex flex-wrap items-end gap-2"
          onKeyDown={event => { if (event.key === 'Escape' && !savingTag) closeTag(); }}>
          <label className="block min-w-0 flex-1 text-sm font-semibold">
            <span className="block">New tag</span>
            <input ref={tagInput} value={tag} onChange={event => setTag(event.target.value)} required maxLength={40} disabled={savingTag}
              className="min-h-11 w-full rounded-lg border border-input bg-input-background px-3 text-sm" />
          </label>
          <button type="button" disabled={savingTag} onClick={closeTag} className="min-h-11 rounded-lg px-3 text-sm hover:bg-muted">Cancel</button>
          <button type="submit" disabled={savingTag} className="min-h-11 rounded-lg bg-primary px-3 text-sm text-primary-foreground">{savingTag ? 'Saving…' : 'Save tag'}</button>
        </form>}
        {item.title && (
          <p className="text-sm font-semibold text-gray-800 leading-snug mb-1">{item.title}</p>
        )}
        {item.content && (
          <p className="text-sm text-gray-600 leading-relaxed line-clamp-3">{item.content}</p>
        )}
        {item.type === 'link' && item.url && (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-indigo-500 hover:text-indigo-700 mt-1 transition-colors"
          >
            <ExternalLink className="w-3 h-3" />
            {item.domain ?? item.url}
          </a>
        )}
        {item.type === 'file' && item.fileName && !item.title && (
          <p className="text-xs text-gray-500 font-mono">{item.fileName}</p>
        )}

        {/* Tags */}
        {item.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {item.tags.map(tag => (
              <span key={tag} className="text-[10px] px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Smart suggestion */}
      {item.suggestion && (
        <div className="mx-4 mb-3 flex items-center gap-2 px-3 py-2 bg-blue-50 border border-blue-100 rounded-xl">
          <Lightbulb className="w-3.5 h-3.5 text-blue-400 flex-none" />
          <p className="text-xs text-blue-700 flex-1">{item.suggestion.text}</p>
          <button
            onClick={() => onPromote(item.id, item.suggestion!.destination)}
            className="text-[10px] font-semibold text-blue-600 hover:text-blue-800 whitespace-nowrap transition-colors"
          >
            {item.suggestion.action}
          </button>
          <button
            onClick={() => onDismissSuggestion(item.id)}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}
    </motion.div>
  );
}

// ─── main ─────────────────────────────────────────────────────────────────────

export function InboxTab({ projectId }: { projectId: number }) {
  const [items, setItems] = useInboxItems(projectId);
  const [, setResources] = useResources(projectId);
  const [, setTasks] = useTasks(projectId);
  const [query, setQuery] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const currentUser = useCurrentUser();

  const q = query.trim().toLowerCase();

  const allTags = [...new Set(items.flatMap(i => i.tags))].sort();

  const filtered = items.filter(item => {
    const matchesQuery = !q || [item.title, item.content, item.url, item.domain, item.fileName, ...item.tags]
      .some(v => v?.toLowerCase().includes(q));
    const matchesTag = !tagFilter || item.tags.includes(tagFilter);
    return matchesQuery && matchesTag;
  });

  const handleAdd = async (item: InboxItem) => {
    await setItems(prev => [item, ...prev]);
    toast.success('Saved to Inbox');
    void recordActivity(projectId, { type: 'inbox', author: currentUser.name, initials: currentUser.initials, action: `added ${item.type === 'note' ? 'a note' : `a ${item.type}`} to Inbox`, detail: item.title });
  };

  const handleBookmark = (id: string) => {
    setItems(prev => prev.map(i => i.id === id ? { ...i, bookmarked: !i.bookmarked } : i));
  };

  const handleTag = (id: string, tag: string) =>
    setItems(prev => prev.map(i => i.id === id ? { ...i, tags: [...new Set([...i.tags, tag])] } : i));

  const handleDelete = (id: string) => {
    setItems(prev => prev.filter(i => i.id !== id));
    toast.success('Removed from Inbox');
  };

  const handleDismissSuggestion = (id: string) => {
    setItems(prev => prev.map(i => i.id === id ? { ...i, suggestion: undefined } : i));
  };

  const handlePromote = (id: string, destination: string) => {
    const item = items.find(i => i.id === id);
    if (!item) return;

    if (destination === 'resources') {
      const resource: any = {
        id: `r-${Date.now()}`,
        title: item.title ?? item.fileName ?? 'Inbox item',
        type: item.type === 'link' ? 'link' : 'file',
        fileType: item.fileType,
        url: item.url ?? '#',
        category: 'General Resources',
        addedBy: currentUser.name,
        addedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        description: item.content,
      };
      setResources(prev => [resource, ...prev]);
      toast.success(`Added "${resource.title}" to Resources`);
    } else if (destination === 'task') {
      const task: any = {
        id: Date.now(),
        title: item.title ?? item.content?.slice(0, 60) ?? 'New task',
        description: item.content,
        assignee: currentUser.name,
        initials: currentUser.initials,
        status: 'Pending',
        due: 'TBD',
        priority: 'Medium',
      };
      setTasks(prev => [task, ...prev]);
      toast.success(`Task created: "${task.title}"`);
    } else if (destination === 'paper') {
      // Tag for paper reference — no strict section slot to insert into
      toast.success(`Flagged for paper`, { description: 'Find it in Resources under "Paper Material".' });
      const resource: any = {
        id: `r-${Date.now()}`,
        title: item.title ?? item.fileName ?? 'Paper reference',
        type: item.type === 'link' ? 'link' : 'file',
        fileType: item.fileType,
        url: item.url ?? '#',
        category: 'Related Literature',
        addedBy: currentUser.name,
        addedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        description: `From Inbox: ${item.content ?? ''}`,
      };
      setResources(prev => [resource, ...prev]);
    }

    setItems(prev => prev.map(i => i.id === id ? { ...i, suggestion: undefined } : i));
  };

  return (
    <div className="space-y-4">
      {/* Quick-add */}
      <QuickAddBar onAdd={handleAdd} />

      {/* Search + tag filters */}
      {items.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search notes, links, files…"
              className="w-full pl-8 pr-3 py-2 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder:text-gray-400"
            />
            {query && (
              <button aria-label="Clear Inbox search" onClick={() => setQuery('')} className="absolute right-0 top-1/2 grid size-11 -translate-y-1/2 place-items-center text-muted-foreground hover:text-foreground">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {allTags.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {allTags.map(tag => (
                <button
                  key={tag}
                  onClick={() => setTagFilter(tagFilter === tag ? '' : tag)}
                  className={`text-[11px] px-2.5 py-1.5 rounded-lg border transition-all ${
                    tagFilter === tag ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Item count / empty */}
      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center mb-4">
            <StickyNote className="w-5 h-5 text-amber-400" />
          </div>
          <h3 className="font-medium text-gray-700 mb-1">Your Inbox is empty</h3>
          <p className="text-sm text-gray-400 max-w-xs">
            Save notes, links, and files here — no category required. Organize them when it feels right.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-sm text-gray-500">No items match your search.</p>
          <button onClick={() => { setQuery(''); setTagFilter(''); }} className="mt-2 text-xs text-blue-600 hover:underline">
            Clear filters
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-gray-400">
            {filtered.length} item{filtered.length !== 1 ? 's' : ''}
            {q || tagFilter ? ' · filtered' : ''}
          </p>
          <AnimatePresence>
            {filtered.map(item => (
              <InboxCard
                key={item.id}
                item={item}
                onBookmark={handleBookmark}
                onTag={handleTag}
                onDelete={handleDelete}
                onDismissSuggestion={handleDismissSuggestion}
                onPromote={handlePromote}
              />
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
