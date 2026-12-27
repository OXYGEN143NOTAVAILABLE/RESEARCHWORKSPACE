import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router';
import {
  FileText, Link2, Paperclip, Bookmark, BookmarkCheck,
  Search, X, ExternalLink, Trash2,
  MoreHorizontal, Library, ArrowLeft,
} from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { TopNav } from './TopNav';
import { ProfileModal } from './ProfileModal';
import { libraryItems as seed, LibraryItem, LibraryItemType } from '../data/library';
import { projects } from '../data/projects';

// ─── helpers ─────────────────────────────────────────────────────────────────

function extractDomain(url: string) {
  try { return new URL(url).hostname.replace('www.', ''); } catch { return url; }
}

function typeIcon(type: LibraryItemType, fileType?: string) {
  if (type === 'link') return <Link2 className="w-4 h-4 text-indigo-400" />;
  if (fileType === 'PDF') return <FileText className="w-4 h-4 text-red-400" />;
  if (fileType === 'DOCX') return <FileText className="w-4 h-4 text-blue-400" />;
  return <Paperclip className="w-4 h-4 text-gray-400" />;
}

function typeBg(type: LibraryItemType) {
  if (type === 'link') return 'bg-indigo-50';
  if (type === 'paper') return 'bg-red-50';
  return 'bg-gray-100';
}

function highlight(text: string, query: string): React.ReactNode {
  if (!query.trim()) return text;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-amber-100 text-amber-900 rounded px-0.5">{text.slice(idx, idx + query.length)}</mark>
      {text.slice(idx + query.length)}
    </>
  );
}

// ─── quick save bar ───────────────────────────────────────────────────────────

function QuickSaveBar({ onSave }: { onSave: (item: LibraryItem) => void }) {
  const [mode, setMode] = useState<'link' | 'file'>('link');
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [why, setWhy] = useState('');
  const [focused, setFocused] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSaveLink = () => {
    if (!url.trim()) return;
    const domain = extractDomain(url);
    onSave({
      id: `lib-${Date.now()}`,
      type: 'link',
      title: title.trim() || domain,
      url: url.trim(),
      domain,
      why: why.trim() || undefined,
      tags: [],
      bookmarked: false,
      linkedProjectIds: [],
      savedAt: 'Just now',
    });
    setUrl(''); setTitle(''); setWhy('');
    toast.success('Saved to library');
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toUpperCase() ?? 'FILE';
    onSave({
      id: `lib-${Date.now()}`,
      type: 'file',
      title: file.name.replace(/\.[^/.]+$/, ''),
      fileName: file.name,
      fileType: ext,
      why: why.trim() || undefined,
      tags: [],
      bookmarked: false,
      linkedProjectIds: [],
      savedAt: 'Just now',
    });
    setWhy('');
    e.target.value = '';
    toast.success('File saved to library');
  };

  return (
    <div className={`bg-white border rounded-2xl overflow-hidden transition-all ${focused ? 'border-blue-300 shadow-sm' : 'border-gray-200'}`}>
      {/* Mode tabs */}
      <div className="flex border-b border-gray-100 px-3 pt-2.5 pb-0">
        {(['link', 'file'] as const).map(m => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-t-lg border-b-2 transition-colors ${
              mode === m ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-400 hover:text-gray-600'
            }`}
          >
            {m === 'link' ? <Link2 className="w-3.5 h-3.5" /> : <Paperclip className="w-3.5 h-3.5" />}
            {m === 'link' ? 'URL / Paper link' : 'Upload file'}
          </button>
        ))}
      </div>

      <div className="p-3 space-y-2">
        {mode === 'link' ? (
          <>
            <input
              type="url"
              value={url}
              onChange={e => setUrl(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onKeyDown={e => e.key === 'Enter' && handleSaveLink()}
              placeholder="Paste a URL or DOI…"
              className="w-full text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none"
              autoFocus
            />
            {url && (
              <input
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSaveLink()}
                placeholder="Title (optional)"
                className="w-full text-xs text-gray-600 placeholder:text-gray-400 focus:outline-none border-t border-gray-100 pt-2"
              />
            )}
          </>
        ) : (
          <label className="flex items-center gap-3 py-3 border-2 border-dashed border-gray-200 rounded-xl px-4 cursor-pointer hover:border-blue-300 hover:bg-blue-50 transition-colors group">
            <Paperclip className="w-4 h-4 text-gray-300 group-hover:text-blue-400 flex-none transition-colors" />
            <div>
              <p className="text-sm font-medium text-gray-500 group-hover:text-blue-600">Click to upload</p>
              <p className="text-[10px] text-gray-400">PDF, DOCX, XLSX, images, anything</p>
            </div>
            <input ref={fileInputRef} type="file" className="hidden" onChange={handleFile} />
          </label>
        )}
        <input
          type="text"
          value={why}
          onChange={e => setWhy(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={e => mode === 'link' && e.key === 'Enter' && handleSaveLink()}
          placeholder="Why is this relevant? (optional)"
          className="w-full text-xs text-gray-500 placeholder:text-gray-400 focus:outline-none border-t border-gray-100 pt-2 italic"
        />
        <div className="flex items-center justify-between pt-1">
          <p className="text-[10px] text-gray-400">No project or category required · organize when it feels right</p>
          {mode === 'link' && (
            <button
              onClick={handleSaveLink}
              disabled={!url.trim()}
              className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-40 rounded-lg transition-colors"
            >
              Save
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── item row ─────────────────────────────────────────────────────────────────

function LibraryRow({
  item,
  query,
  onBookmark,
  onDelete,
}: {
  item: LibraryItem;
  query: string;
  onBookmark: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const linkedProjects = projects.filter(p => item.linkedProjectIds.includes(p.id));

  return (
    <div className="flex items-start gap-3 px-4 py-3.5 hover:bg-gray-50 transition-colors group">
      {/* Icon */}
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-none mt-0.5 ${typeBg(item.type)}`}>
        {typeIcon(item.type, item.fileType)}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start gap-2">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-gray-800 leading-snug group-hover:text-blue-600 transition-colors">
              {highlight(item.title, query)}
            </p>
            {item.why && (
              <p className="text-xs text-gray-400 mt-0.5 leading-relaxed italic">
                {highlight(item.why, query)}
              </p>
            )}
          </div>
          {item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={e => e.stopPropagation()}
              className="flex-none p-1.5 rounded-lg text-gray-300 hover:text-indigo-500 hover:bg-indigo-50 transition-colors opacity-0 group-hover:opacity-100 mt-0.5"
              title="Open"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        {/* Meta row */}
        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          {item.domain && (
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-500">{item.domain}</span>
          )}
          {item.fileType && (
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-red-50 text-red-500">{item.fileType}</span>
          )}
          {linkedProjects.map(p => (
            <button
              key={p.id}
              onClick={() => navigate(`/project/${p.id}`)}
              className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-500 hover:bg-blue-100 transition-colors"
            >
              {p.title.length > 20 ? p.title.slice(0, 20) + '…' : p.title}
            </button>
          ))}
          {item.tags.map(tag => (
            <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">#{tag}</span>
          ))}
          <span className="text-[10px] text-gray-400">{item.savedAt}</span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1 flex-none opacity-0 group-hover:opacity-100 transition-opacity mt-0.5">
        <button
          onClick={() => onBookmark(item.id)}
          className={`p-1.5 rounded-lg transition-colors ${item.bookmarked ? 'text-amber-500' : 'text-gray-300 hover:text-amber-500 hover:bg-amber-50'}`}
          title={item.bookmarked ? 'Remove bookmark' : 'Bookmark'}
        >
          {item.bookmarked ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
        </button>
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setMenuOpen(p => !p)}
            className="p-1.5 text-gray-300 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-full mt-1 w-40 bg-white rounded-xl shadow-lg border border-gray-200 py-1 z-20">
              <button
                onClick={() => { onDelete(item.id); setMenuOpen(false); }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-red-500 hover:bg-red-50 transition-colors text-left"
              >
                <Trash2 className="w-3.5 h-3.5" /> Remove
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── main page ────────────────────────────────────────────────────────────────

const FILTERS = [
  { key: 'all',       label: 'All' },
  { key: 'paper',     label: 'Papers' },
  { key: 'link',      label: 'Links' },
  { key: 'file',      label: 'Files' },
  { key: 'bookmarked', label: 'Bookmarked' },
] as const;

type FilterKey = typeof FILTERS[number]['key'];

export function PersonalLibrary() {
  const navigate = useNavigate();
  const [items, setItems] = useState<LibraryItem[]>(seed);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const q = query.trim().toLowerCase();

  const afterSearch = q
    ? items.filter(item =>
        item.title.toLowerCase().includes(q) ||
        item.why?.toLowerCase().includes(q) ||
        item.domain?.toLowerCase().includes(q) ||
        item.fileName?.toLowerCase().includes(q) ||
        item.tags.some(t => t.toLowerCase().includes(q))
      )
    : items;

  const filtered = afterSearch.filter(item => {
    if (filter === 'all') return true;
    if (filter === 'bookmarked') return item.bookmarked;
    return item.type === filter;
  });

  const counts: Record<FilterKey, number> = {
    all: afterSearch.length,
    paper: afterSearch.filter(i => i.type === 'paper').length,
    link: afterSearch.filter(i => i.type === 'link').length,
    file: afterSearch.filter(i => i.type === 'file').length,
    bookmarked: afterSearch.filter(i => i.bookmarked).length,
  };

  const handleSave = (item: LibraryItem) => setItems(prev => [item, ...prev]);

  const handleBookmark = (id: string) =>
    setItems(prev => prev.map(i => i.id === id ? { ...i, bookmarked: !i.bookmarked } : i));

  const handleDelete = (id: string) => {
    setItems(prev => prev.filter(i => i.id !== id));
    toast.success('Removed from library');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <TopNav onProfileClick={() => setIsProfileOpen(true)} />

      <main className="pt-20 pb-16 px-4 sm:px-6 max-w-4xl mx-auto">
        <div className="space-y-5">

          {/* Header */}
          <div className="flex items-start gap-3">
            <button
              onClick={() => navigate('/')}
              className="mt-1 p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors flex-none"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex-1">
              <div className="flex items-center gap-2.5">
                <Library className="w-5 h-5 text-indigo-500" />
                <h1 className="text-2xl font-semibold text-gray-800">Personal Library</h1>
              </div>
              <p className="text-sm text-gray-400 mt-0.5 pl-7">
                Your flat shelf of papers, links, and files. Save anything — organize when it feels right.
              </p>
            </div>
          </div>

          {/* Quick save bar */}
          <QuickSaveBar onSave={handleSave} />

          {/* Search + filters */}
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search by title, notes, domain, tags…"
                className="w-full pl-9 pr-8 py-2.5 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-gray-400"
              />
              {query && (
                <button
                  onClick={() => { setQuery(''); searchRef.current?.focus(); }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {FILTERS.map(f => (
                <button
                  key={f.key}
                  onClick={() => setFilter(f.key)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-all ${
                    filter === f.key
                      ? 'bg-gray-800 text-white border-gray-800'
                      : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  {f.label}
                  <span className={`text-[10px] font-semibold ${filter === f.key ? 'opacity-70' : 'text-gray-400'}`}>
                    {counts[f.key]}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Item list */}
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center mb-4">
                <Library className="w-5 h-5 text-indigo-400" />
              </div>
              <h3 className="font-medium text-gray-700 mb-1">
                {q ? 'Nothing matched' : 'Your library is empty'}
              </h3>
              <p className="text-sm text-gray-400 max-w-xs">
                {q
                  ? `No results for "${query}". Try different keywords.`
                  : 'Save a paper link or upload a file to start your library.'}
              </p>
              {q && (
                <button onClick={() => setQuery('')} className="mt-3 text-xs text-blue-600 hover:underline">
                  Clear search
                </button>
              )}
            </div>
          ) : (
            <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-100 bg-gray-50/60">
                <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                  {filter === 'all' ? 'All items' : FILTERS.find(f => f.key === filter)?.label}
                </p>
                <span className="text-[10px] text-gray-400">
                  {filtered.length} item{filtered.length !== 1 ? 's' : ''}
                  {q || filter !== 'all' ? ' · filtered' : ''}
                </span>
              </div>
              <div className="divide-y divide-gray-50">
                <AnimatePresence mode="popLayout">
                  {filtered.map(item => (
                    <motion.div
                      key={item.id}
                      layout
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                    >
                      <LibraryRow
                        item={item}
                        query={query}
                        onBookmark={handleBookmark}
                        onDelete={handleDelete}
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          )}
        </div>
      </main>

      <ProfileModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
    </div>
  );
}
