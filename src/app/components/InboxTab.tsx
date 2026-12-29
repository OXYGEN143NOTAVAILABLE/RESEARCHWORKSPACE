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
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from './ui/dropdown-menu';
import { WorkspaceEmptyState, InlineMetaRow } from './ui/WorkspacePrimitives';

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
    { key: 'note', label: 'Note',  icon: <StickyNote className="h-3.5 w-3.5" /> },
    { key: 'link', label: 'Link',  icon: <Link2 className="h-3.5 w-3.5" /> },
    { key: 'file', label: 'File',  icon: <Paperclip className="h-3.5 w-3.5" /> },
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
    <div className={`overflow-hidden rounded-xl border bg-card transition-colors ${focused ? 'border-primary/60' : 'border-border'}`}>
      <div className="flex items-center gap-0 border-b border-border bg-muted/40 px-3 pt-2">
        {modes.map(m => (
          <button
            key={m.key}
            type="button"
            aria-pressed={mode === m.key}
            onClick={() => { setMode(m.key); if (m.key === 'note') setTimeout(() => textareaRef.current?.focus(), 50); }}
            className={`flex min-h-10 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-xs font-medium transition-colors ${
              mode === m.key
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {m.icon}{m.label}
          </button>
        ))}
      </div>

      <div className="p-4">
        {mode === 'note' && (
          <div>
            <textarea
              ref={textareaRef}
              value={noteText}
              aria-label="Quick research note"
              onChange={e => setNoteText(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); handleSaveNote(); } }}
              placeholder={"What's on your mind? First line becomes the title if you write multiple lines.\nPress Ctrl/⌘ + Enter to save."}
              rows={3}
              className="w-full resize-none bg-transparent text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-3">
              <p className="text-xs text-muted-foreground">No category required · save now, organize later</p>
              <button
                type="button"
                onClick={handleSaveNote}
                disabled={!noteText.trim()}
                className="min-h-10 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:bg-muted disabled:text-muted-foreground"
              >
                Save note
              </button>
            </div>
          </div>
        )}

        {mode === 'link' && (
          <div className="space-y-2.5">
            <input
              type="url"
              aria-label="Inbox link URL"
              value={linkUrl}
              onChange={e => setLinkUrl(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onKeyDown={e => e.key === 'Enter' && handleSaveLink()}
              placeholder="Paste a URL…"
              className="min-h-10 w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              autoFocus
            />
            {linkUrl && (
              <>
                <input
                  type="text"
                  aria-label="Link title"
                  value={linkTitle}
                  onChange={e => setLinkTitle(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleSaveLink()}
                  placeholder="Title (optional)"
                  className="min-h-10 w-full border-t border-border bg-transparent pt-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                />
                <input
                  type="text"
                  aria-label="Link relevance note"
                  value={linkWhy}
                  onChange={e => setLinkWhy(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleSaveLink()}
                  placeholder="Why is this relevant? (optional)"
                  className="min-h-9 w-full border-t border-border bg-transparent pt-2 text-xs italic text-muted-foreground placeholder:text-muted-foreground/80 focus:outline-none"
                />
              </>
            )}
            <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
              <p className="text-xs text-muted-foreground">Title and category can be added later</p>
              <button
                type="button"
                onClick={handleSaveLink}
                disabled={!linkUrl.trim()}
                className="min-h-10 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:bg-muted disabled:text-muted-foreground"
              >
                Save link
              </button>
            </div>
          </div>
        )}

        {mode === 'file' && (
          <div className="space-y-2.5">
            <label className="group flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/30 py-6 transition-colors hover:border-primary/50 hover:bg-accent/40">
              <Paperclip className="mb-2 h-5 w-5 text-muted-foreground transition-colors group-hover:text-primary" />
              <p className="text-sm font-medium text-foreground">Click to attach a file reference</p>
              <p className="mt-0.5 text-xs text-muted-foreground">PDF, DOCX, XLSX, images, or notes</p>
              <input type="file" className="sr-only" onChange={handleFileChange} />
            </label>
            <input
              type="text"
              aria-label="File relevance note"
              value={fileWhy}
              onChange={e => setFileWhy(e.target.value)}
              placeholder="Why is this relevant? (optional)"
              className="min-h-9 w-full border-t border-border bg-transparent pt-2 text-xs italic text-muted-foreground placeholder:text-muted-foreground/80 focus:outline-none"
            />
          </div>
        )}
      </div>
    </div>
  );
}

// ─── item card ────────────────────────────────────────────────────────────────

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

  const typeIcon = item.type === 'note'
    ? <StickyNote className="h-3.5 w-3.5 text-amber-600" />
    : item.type === 'link'
      ? <Link2 className="h-3.5 w-3.5 text-primary" />
      : <Paperclip className="h-3.5 w-3.5 text-muted-foreground" />;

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
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.16 }}
      className="overflow-hidden rounded-xl border border-border bg-card transition-colors"
    >
      <div className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-2">
        <div className="flex items-center gap-2">
          {typeIcon}
          <InlineMetaRow
            items={[
              <span className="font-semibold text-foreground">{typeLabel}</span>,
              item.fileType,
              item.bookmarked ? (
                <span className="inline-flex items-center gap-1 text-primary">
                  <BookmarkCheck className="h-3.5 w-3.5" />
                  Bookmarked
                </span>
              ) : null,
            ]}
          />
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground tabular-nums">{timeAgo(item.createdAt)}</span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                ref={menuTrigger}
                type="button"
                aria-label={`Actions for ${item.title || typeLabel.toLowerCase()}`}
                className="grid size-10 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <MoreHorizontal className="size-4" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" onCloseAutoFocus={event => { if (tagging) { event.preventDefault(); tagInput.current?.focus(); } }}>
              {menuActions.map(action => (
                <DropdownMenuItem key={action.label} onSelect={action.onClick} className="min-h-10">
                  {action.icon}{action.label}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem className="min-h-10" variant="destructive" onSelect={() => onDelete(item.id)}>
                <Trash2 className="size-4" /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="px-4 py-3.5">
        {tagging && (
          <form
            onSubmit={submitTag}
            className="mb-3 flex flex-wrap items-end gap-2"
            onKeyDown={event => { if (event.key === 'Escape' && !savingTag) closeTag(); }}
          >
            <label className="block min-w-0 flex-1 text-xs font-medium text-muted-foreground">
              <span className="mb-1 block">New tag</span>
              <input
                ref={tagInput}
                value={tag}
                onChange={event => setTag(event.target.value)}
                required
                maxLength={40}
                disabled={savingTag}
                className="min-h-10 w-full rounded-lg border border-input bg-input-background px-3 text-sm text-foreground"
              />
            </label>
            <button type="button" disabled={savingTag} onClick={closeTag} className="min-h-10 rounded-lg px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">Cancel</button>
            <button type="submit" disabled={savingTag} className="min-h-10 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground">{savingTag ? 'Saving…' : 'Save tag'}</button>
          </form>
        )}
        {item.title && (
          <p className="mb-1 text-sm font-semibold leading-snug text-foreground">{item.title}</p>
        )}
        {item.content && (
          <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">{item.content}</p>
        )}
        {item.type === 'link' && item.url && (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {item.domain ?? item.url}
          </a>
        )}
        {item.type === 'file' && item.fileName && !item.title && (
          <p className="font-mono text-xs text-muted-foreground">{item.fileName}</p>
        )}

        {item.tags.length > 0 && (
          <InlineMetaRow
            className="mt-2.5"
            items={item.tags.map(t => `#${t}`)}
          />
        )}
      </div>

      {item.suggestion && (
        <div className="mx-4 mb-3.5 flex items-center gap-2.5 rounded-lg border border-border bg-accent/60 px-3 py-2">
          <Lightbulb className="h-4 w-4 flex-none text-accent-foreground" />
          <p className="flex-1 text-xs text-foreground">{item.suggestion.text}</p>
          <button
            type="button"
            onClick={() => onPromote(item.id, item.suggestion!.destination)}
            className="min-h-9 whitespace-nowrap rounded-md px-2.5 text-xs font-semibold text-primary transition-colors hover:bg-card"
          >
            {item.suggestion.action}
          </button>
          <button
            type="button"
            aria-label="Dismiss suggestion"
            onClick={() => onDismissSuggestion(item.id)}
            className="grid size-9 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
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
      toast.success('Flagged for paper', { description: 'Find it in Resources under "Related Literature".' });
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
      <QuickAddBar onAdd={handleAdd} />

      {items.length > 0 && (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              aria-label="Search inbox items"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search notes, links, files…"
              className="min-h-11 w-full rounded-xl border border-input bg-card py-2 pl-10 pr-11 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear Inbox search"
                onClick={() => setQuery('')}
                className="absolute right-0 top-1/2 grid size-11 -translate-y-1/2 place-items-center text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          {allTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {allTags.map(tag => (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={tagFilter === tag}
                  onClick={() => setTagFilter(tagFilter === tag ? '' : tag)}
                  className={`min-h-9 rounded-lg border px-3 text-xs font-medium transition-colors ${
                    tagFilter === tag
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {items.length === 0 ? (
        <WorkspaceEmptyState
          icon={<StickyNote className="h-5 w-5" />}
          title="Your Inbox is empty"
          description="Capture raw notes, links, and files here — no category required. Promote them into tasks or resources when ready."
        />
      ) : filtered.length === 0 ? (
        <WorkspaceEmptyState
          icon={<Search className="h-5 w-5" />}
          title="No matching items"
          description="Nothing in your Inbox matched the active search or tag filter."
          action={
            <button
              type="button"
              onClick={() => { setQuery(''); setTagFilter(''); }}
              className="min-h-10 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
            >
              Clear filters
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground tabular-nums">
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
