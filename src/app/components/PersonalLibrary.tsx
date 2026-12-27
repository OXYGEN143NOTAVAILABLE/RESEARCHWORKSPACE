import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router';
import {
  FileText, Link2, Paperclip, Bookmark, BookmarkCheck,
  Search, X, ExternalLink, Trash2, MoreHorizontal, Library,
  Folder, Plus, Check, ChevronDown, FolderOpen,
} from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import {
  LibraryItem, LibraryItemType,
  LibraryCategory, CAT_COLOR_KEYS, CatColorKey,
} from '../data/library';
import { useLibraryItems, useLibraryCategories } from '../context/AppStore';
import { useProjects } from '../context/ProjectsContext';
import { ResearchProject } from '../data/projects';

// ─── color styles ─────────────────────────────────────────────────────────────

const CAT_STYLES: Record<CatColorKey, {
  rowActive: string;
  iconBg: string;
  iconColor: string;
  badge: string;
  dot: string;
}> = {
  blue:   { rowActive: 'bg-blue-50 text-blue-800',     iconBg: 'bg-blue-100',   iconColor: 'text-blue-500',   badge: 'bg-blue-50 text-blue-600',   dot: 'bg-blue-400' },
  violet: { rowActive: 'bg-violet-50 text-violet-800', iconBg: 'bg-violet-100', iconColor: 'text-violet-500', badge: 'bg-violet-50 text-violet-600', dot: 'bg-violet-400' },
  green:  { rowActive: 'bg-green-50 text-green-800',   iconBg: 'bg-green-100',  iconColor: 'text-green-500',  badge: 'bg-green-50 text-green-600',  dot: 'bg-green-400' },
  teal:   { rowActive: 'bg-teal-50 text-teal-800',     iconBg: 'bg-teal-100',   iconColor: 'text-teal-500',   badge: 'bg-teal-50 text-teal-600',   dot: 'bg-teal-400' },
  amber:  { rowActive: 'bg-amber-50 text-amber-800',   iconBg: 'bg-amber-100',  iconColor: 'text-amber-500',  badge: 'bg-amber-50 text-amber-600',  dot: 'bg-amber-400' },
  rose:   { rowActive: 'bg-rose-50 text-rose-800',     iconBg: 'bg-rose-100',   iconColor: 'text-rose-500',   badge: 'bg-rose-50 text-rose-600',   dot: 'bg-rose-400' },
  slate:  { rowActive: 'bg-slate-100 text-slate-800',  iconBg: 'bg-slate-100',  iconColor: 'text-slate-500',  badge: 'bg-slate-50 text-slate-600', dot: 'bg-slate-400' },
};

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

function QuickSaveBar({
  onSave,
  categories,
}: {
  onSave: (item: LibraryItem) => void;
  categories: LibraryCategory[];
}) {
  const [mode, setMode] = useState<'link' | 'file'>('link');
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [why, setWhy] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [showCatPicker, setShowCatPicker] = useState(false);
  const [focused, setFocused] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const catRef = useRef<HTMLDivElement>(null);

  const selectedCat = categories.find(c => c.id === categoryId);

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
      category: categoryId || undefined,
      bookmarked: false,
      linkedProjectIds: [],
      savedAt: 'Just now',
    });
    setUrl(''); setTitle(''); setWhy(''); setCategoryId('');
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
      category: categoryId || undefined,
      bookmarked: false,
      linkedProjectIds: [],
      savedAt: 'Just now',
    });
    setWhy(''); setCategoryId('');
    e.target.value = '';
    toast.success('File saved to library');
  };

  return (
    <div className={`bg-white border rounded-2xl overflow-hidden transition-all ${focused ? 'border-blue-300 shadow-sm' : 'border-gray-200'}`}>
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

        <div className="flex items-center justify-between pt-1 border-t border-gray-100">
          <div
            ref={catRef}
            className="relative"
            onBlur={e => { if (!catRef.current?.contains(e.relatedTarget as Node)) setShowCatPicker(false); }}
          >
            <button
              onClick={() => setShowCatPicker(p => !p)}
              className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-600 transition-colors py-0.5 px-1 rounded-lg hover:bg-gray-100"
            >
              {selectedCat ? (
                <>
                  <div className={`w-2 h-2 rounded-full ${CAT_STYLES[selectedCat.colorKey].dot}`} />
                  <span className="text-gray-600 font-medium">{selectedCat.name}</span>
                </>
              ) : (
                <>
                  <FolderOpen className="w-3 h-3" />
                  <span>Category</span>
                </>
              )}
              <ChevronDown className="w-3 h-3 opacity-60" />
            </button>

            {showCatPicker && (
              <div className="absolute left-0 bottom-full mb-1.5 w-44 bg-white rounded-xl shadow-lg border border-gray-200 py-1 z-30">
                <button
                  onClick={() => { setCategoryId(''); setShowCatPicker(false); }}
                  className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-xs hover:bg-gray-50 transition-colors text-left ${!categoryId ? 'font-semibold text-gray-700' : 'text-gray-500'}`}
                >
                  <FolderOpen className="w-3.5 h-3.5 text-gray-300" />
                  No category
                  {!categoryId && <Check className="w-3 h-3 text-blue-500 ml-auto" />}
                </button>
                <div className="h-px bg-gray-100 my-0.5" />
                {categories.map(cat => {
                  const s = CAT_STYLES[cat.colorKey];
                  return (
                    <button
                      key={cat.id}
                      onClick={() => { setCategoryId(cat.id); setShowCatPicker(false); }}
                      className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-xs hover:bg-gray-50 transition-colors text-left ${categoryId === cat.id ? 'font-semibold text-gray-700' : 'text-gray-600'}`}
                    >
                      <div className={`w-2 h-2 rounded-full flex-none ${s.dot}`} />
                      {cat.name}
                      {categoryId === cat.id && <Check className="w-3 h-3 text-blue-500 ml-auto" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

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
  categories,
  allProjects,
  onBookmark,
  onDelete,
  onCategoryChange,
}: {
  item: LibraryItem;
  query: string;
  categories: LibraryCategory[];
  allProjects: ResearchProject[];
  onBookmark: (id: string) => void;
  onDelete: (id: string) => void;
  onCategoryChange: (id: string, categoryId: string | undefined) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const linkedProjects = allProjects.filter(p => item.linkedProjectIds.includes(p.id));
  const assignedCat = categories.find(c => c.id === item.category);

  return (
    <div className="flex items-start gap-3 px-4 py-3.5 hover:bg-gray-50 transition-colors group">
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-none mt-0.5 ${typeBg(item.type)}`}>
        {typeIcon(item.type, item.fileType)}
      </div>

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

        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          {assignedCat && (
            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${CAT_STYLES[assignedCat.colorKey].badge}`}>
              {assignedCat.name}
            </span>
          )}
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

      <div className="flex items-center gap-1 flex-none opacity-0 group-hover:opacity-100 transition-opacity mt-0.5">
        <button
          onClick={() => onBookmark(item.id)}
          className={`p-1.5 rounded-lg transition-colors ${item.bookmarked ? 'text-amber-500' : 'text-gray-300 hover:text-amber-500 hover:bg-amber-50'}`}
          title={item.bookmarked ? 'Remove bookmark' : 'Bookmark'}
        >
          {item.bookmarked ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
        </button>

        <div
          className="relative"
          ref={menuRef}
          onBlur={e => { if (!menuRef.current?.contains(e.relatedTarget as Node)) setMenuOpen(false); }}
        >
          <button
            onClick={() => setMenuOpen(p => !p)}
            className="p-1.5 text-gray-300 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-xl shadow-lg border border-gray-200 py-1.5 z-20">
              <div className="px-3 pb-1">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Move to category</p>
                <div className="space-y-0.5">
                  {categories.map(cat => {
                    const s = CAT_STYLES[cat.colorKey];
                    const isSelected = item.category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        onClick={() => { onCategoryChange(item.id, isSelected ? undefined : cat.id); setMenuOpen(false); }}
                        className={`w-full flex items-center gap-2 px-2 py-1.5 text-xs rounded-lg transition-colors text-left ${
                          isSelected ? 'bg-gray-100 font-semibold text-gray-800' : 'text-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        <div className={`w-2 h-2 rounded-full flex-none ${s.dot}`} />
                        <span className="flex-1 truncate">{cat.name}</span>
                        {isSelected && <Check className="w-3 h-3 text-blue-500 flex-none" />}
                      </button>
                    );
                  })}
                  {item.category && (
                    <button
                      onClick={() => { onCategoryChange(item.id, undefined); setMenuOpen(false); }}
                      className="w-full flex items-center gap-2 px-2 py-1.5 text-xs text-gray-400 hover:bg-gray-50 rounded-lg transition-colors text-left"
                    >
                      <X className="w-3 h-3 flex-none" />
                      Remove category
                    </button>
                  )}
                </div>
              </div>
              <div className="h-px bg-gray-100 my-1" />
              <button
                onClick={() => { onDelete(item.id); setMenuOpen(false); }}
                className="w-full flex items-center gap-2.5 px-3 py-1.5 text-xs text-red-500 hover:bg-red-50 transition-colors text-left"
              >
                <Trash2 className="w-3.5 h-3.5" /> Remove from library
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── categories sidebar ───────────────────────────────────────────────────────

function CategoriesSidebar({
  categories,
  activeCategoryId,
  itemCounts,
  uncatCount,
  totalCount,
  showNewCat,
  newCatName,
  newCatColor,
  onSelectCategory,
  onShowNewCat,
  onNewCatName,
  onNewCatColor,
  onCreateCategory,
  onCancelNewCat,
}: {
  categories: LibraryCategory[];
  activeCategoryId: string | null;
  itemCounts: (id: string) => number;
  uncatCount: number;
  totalCount: number;
  showNewCat: boolean;
  newCatName: string;
  newCatColor: CatColorKey;
  onSelectCategory: (id: string | null) => void;
  onShowNewCat: () => void;
  onNewCatName: (v: string) => void;
  onNewCatColor: (v: CatColorKey) => void;
  onCreateCategory: () => void;
  onCancelNewCat: () => void;
}) {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <div className="flex items-center gap-1.5">
          <Folder className="w-3.5 h-3.5 text-gray-400" />
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Categories</p>
        </div>
        {!showNewCat && (
          <button
            onClick={onShowNewCat}
            className="p-1 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
            title="New category"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* List */}
      <div className="p-2 space-y-0.5">
        {/* All items */}
        <button
          onClick={() => onSelectCategory(null)}
          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors ${
            !activeCategoryId ? 'bg-gray-100' : 'hover:bg-gray-50'
          }`}
        >
          <div className="w-5 h-5 rounded-md flex items-center justify-center flex-none bg-gray-100">
            <Library className="w-3 h-3 text-gray-400" />
          </div>
          <span className={`flex-1 text-xs truncate ${!activeCategoryId ? 'font-semibold text-gray-800' : 'text-gray-600'}`}>
            All items
          </span>
          <span className="text-[10px] text-gray-400 flex-none">{totalCount}</span>
        </button>

        {/* Category rows */}
        {categories.map(cat => {
          const s = CAT_STYLES[cat.colorKey];
          const count = itemCounts(cat.id);
          const isActive = activeCategoryId === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => onSelectCategory(isActive ? null : cat.id)}
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors ${
                isActive ? s.rowActive : 'hover:bg-gray-50'
              }`}
            >
              <div className={`w-5 h-5 rounded-md flex items-center justify-center flex-none ${s.iconBg}`}>
                <Folder className={`w-3 h-3 ${s.iconColor}`} />
              </div>
              <span className={`flex-1 text-xs truncate ${isActive ? 'font-semibold' : 'text-gray-600'}`}>
                {cat.name}
              </span>
              <span className="text-[10px] text-gray-400 flex-none">{count}</span>
            </button>
          );
        })}

        {/* Uncategorized — only if items exist without a category */}
        {uncatCount > 0 && (
          <button
            onClick={() => onSelectCategory(activeCategoryId === 'uncategorized' ? null : 'uncategorized')}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors ${
              activeCategoryId === 'uncategorized' ? 'bg-gray-100' : 'hover:bg-gray-50'
            }`}
          >
            <div className="w-5 h-5 rounded-md flex items-center justify-center flex-none bg-gray-100 border border-dashed border-gray-300">
              <Folder className="w-3 h-3 text-gray-300" />
            </div>
            <span className={`flex-1 text-xs italic truncate ${
              activeCategoryId === 'uncategorized' ? 'font-semibold text-gray-800' : 'text-gray-400'
            }`}>
              Uncategorized
            </span>
            <span className="text-[10px] text-gray-400 flex-none">{uncatCount}</span>
          </button>
        )}
      </div>

      {/* New category form */}
      {showNewCat && (
        <div className="px-3 pb-3">
          <div className="border border-blue-200 rounded-xl p-2.5 bg-blue-50/40">
            <input
              autoFocus
              type="text"
              value={newCatName}
              onChange={e => onNewCatName(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') onCreateCategory();
                if (e.key === 'Escape') onCancelNewCat();
              }}
              placeholder="Name…"
              className="text-xs font-semibold bg-transparent focus:outline-none text-gray-700 placeholder:text-gray-400 w-full mb-2"
            />
            <div className="flex items-center gap-1">
              {CAT_COLOR_KEYS.map(key => (
                <button
                  key={key}
                  onClick={() => onNewCatColor(key)}
                  className={`w-3 h-3 rounded-full flex-none transition-all ${CAT_STYLES[key].dot} ${
                    newCatColor === key
                      ? 'ring-2 ring-offset-1 ring-gray-400 scale-110'
                      : 'opacity-60 hover:opacity-90 hover:scale-105'
                  }`}
                />
              ))}
              <div className="flex items-center gap-1.5 ml-auto">
                <button onClick={onCancelNewCat} className="text-[10px] text-gray-400 hover:text-gray-600 transition-colors">
                  Cancel
                </button>
                <button
                  onClick={onCreateCategory}
                  disabled={!newCatName.trim()}
                  className="text-[10px] font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-40 transition-colors"
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── main page ────────────────────────────────────────────────────────────────

const FILTERS = [
  { key: 'all',        label: 'All' },
  { key: 'paper',      label: 'Papers' },
  { key: 'link',       label: 'Links' },
  { key: 'file',       label: 'Files' },
  { key: 'bookmarked', label: 'Bookmarked' },
] as const;

type FilterKey = typeof FILTERS[number]['key'];

export function PersonalLibrary() {
  const [items, setItems] = useLibraryItems();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [categories, setCategories] = useLibraryCategories();
  const { projects: allProjects } = useProjects();
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState<CatColorKey>('blue');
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

  const afterCategory =
    activeCategoryId === 'uncategorized'
      ? afterSearch.filter(i => !i.category)
      : activeCategoryId
        ? afterSearch.filter(i => i.category === activeCategoryId)
        : afterSearch;

  const filtered = afterCategory.filter(item => {
    if (filter === 'all') return true;
    if (filter === 'bookmarked') return item.bookmarked;
    return item.type === filter;
  });

  const counts: Record<FilterKey, number> = {
    all:        afterCategory.length,
    paper:      afterCategory.filter(i => i.type === 'paper').length,
    link:       afterCategory.filter(i => i.type === 'link').length,
    file:       afterCategory.filter(i => i.type === 'file').length,
    bookmarked: afterCategory.filter(i => i.bookmarked).length,
  };

  const catCounts = (id: string) => items.filter(i => i.category === id).length;
  const uncatCount = items.filter(i => !i.category).length;
  const activeCat = categories.find(c => c.id === activeCategoryId);

  const handleSave = (item: LibraryItem) => setItems(prev => [item, ...prev]);
  const handleBookmark = (id: string) =>
    setItems(prev => prev.map(i => i.id === id ? { ...i, bookmarked: !i.bookmarked } : i));
  const handleDelete = (id: string) => {
    setItems(prev => prev.filter(i => i.id !== id));
    toast.success('Removed from library');
  };
  const handleCategoryChange = (id: string, categoryId: string | undefined) =>
    setItems(prev => prev.map(i => i.id === id ? { ...i, category: categoryId } : i));

  const handleCreateCategory = () => {
    const name = newCatName.trim();
    if (!name) return;
    const id = name.toLowerCase().replace(/\s+/g, '-') + '-' + Date.now();
    setCategories(prev => [...prev, { id, name, colorKey: newCatColor }]);
    setShowNewCat(false);
    setNewCatName('');
    setNewCatColor('blue');
    toast.success(`"${name}" created`);
  };

  const listLabel =
    activeCategoryId === 'uncategorized' ? 'Uncategorized'
    : activeCat ? activeCat.name
    : filter === 'all' ? 'All items'
    : FILTERS.find(f => f.key === filter)?.label ?? 'Items';

  return (
    <div className="min-h-screen bg-gray-50">
      <main className="py-8 px-6 max-w-5xl mx-auto">
        <div className="space-y-5">

          {/* Header */}
          <div className="flex items-center gap-2.5">
            <Library className="w-5 h-5 text-indigo-500 flex-none" />
            <div>
              <h1 className="text-2xl font-semibold text-gray-800">Personal Library</h1>
              <p className="text-sm text-gray-400">
                Your shelf of papers, links, and files — organized by category.
              </p>
            </div>
          </div>

          {/* Quick save bar — full width */}
          <QuickSaveBar onSave={handleSave} categories={categories} />

          {/* Two-column layout: items left, categories right */}
          <div className="flex flex-col lg:flex-row gap-4 items-start">

            {/* ── Left: search + filters + item list ── */}
            <div className="flex-1 min-w-0 space-y-3">
              {/* Search */}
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

              {/* Type filter chips + active category breadcrumb */}
              <div className="flex items-center gap-2 flex-wrap">
                {FILTERS.map(f => {
                  const count = counts[f.key];
                  if (f.key !== 'all' && count === 0) return null;
                  return (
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
                        {count}
                      </span>
                    </button>
                  );
                })}

                {activeCategoryId && (
                  <div className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border ${
                    activeCategoryId === 'uncategorized' || !activeCat
                      ? 'bg-gray-100 border-gray-300 text-gray-600'
                      : `${CAT_STYLES[activeCat.colorKey].rowActive} border-transparent`
                  }`}>
                    <Folder className="w-3 h-3" />
                    {activeCategoryId === 'uncategorized' ? 'Uncategorized' : activeCat?.name}
                    <button onClick={() => setActiveCategoryId(null)} className="ml-0.5 opacity-60 hover:opacity-100">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>

              {/* Item list */}
              {filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center bg-white border border-gray-200 rounded-2xl">
                  <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center mb-4">
                    <Library className="w-5 h-5 text-indigo-400" />
                  </div>
                  <h3 className="font-medium text-gray-700 mb-1">
                    {q ? 'Nothing matched' : activeCategoryId ? 'No items in this category' : 'Your library is empty'}
                  </h3>
                  <p className="text-sm text-gray-400 max-w-xs">
                    {q
                      ? `No results for "${query}".`
                      : activeCategoryId
                        ? 'Save items and assign them to this category.'
                        : 'Save a paper link or upload a file to start your library.'}
                  </p>
                  {(q || activeCategoryId) && (
                    <button
                      onClick={() => { setQuery(''); setActiveCategoryId(null); }}
                      className="mt-3 text-xs text-blue-600 hover:underline"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              ) : (
                <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-100 bg-gray-50/60">
                    <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                      {listLabel}
                    </p>
                    <span className="text-[10px] text-gray-400">
                      {filtered.length} item{filtered.length !== 1 ? 's' : ''}
                      {(q || filter !== 'all' || activeCategoryId) ? ' · filtered' : ''}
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
                            categories={categories}
                            allProjects={allProjects}
                            onBookmark={handleBookmark}
                            onDelete={handleDelete}
                            onCategoryChange={handleCategoryChange}
                          />
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </div>
              )}
            </div>

            {/* ── Right: categories sidebar ── */}
            <div className="w-full lg:w-52 flex-none">
              <CategoriesSidebar
                categories={categories}
                activeCategoryId={activeCategoryId}
                itemCounts={catCounts}
                uncatCount={uncatCount}
                totalCount={items.length}
                showNewCat={showNewCat}
                newCatName={newCatName}
                newCatColor={newCatColor}
                onSelectCategory={setActiveCategoryId}
                onShowNewCat={() => setShowNewCat(true)}
                onNewCatName={setNewCatName}
                onNewCatColor={setNewCatColor}
                onCreateCategory={handleCreateCategory}
                onCancelNewCat={() => { setShowNewCat(false); setNewCatName(''); }}
              />
            </div>

          </div>
        </div>
      </main>
    </div>
  );
}
