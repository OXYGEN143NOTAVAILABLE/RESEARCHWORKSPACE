import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router';
import {
  FileText, Link2, Paperclip, Bookmark, BookmarkCheck,
  Search, X, ExternalLink, Trash2, MoreHorizontal, Library,
  Folder, Plus, Check, Download, Eye, Scissors,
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
import { useAuth } from '../context/AuthContext';
import { downloadPrivateFile, safeWebUrl, uploadFile } from '../utils/api';
import { resourceFileType } from '../utils/resourceUpload';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuItem, DropdownMenuCheckboxItem, DropdownMenuSeparator } from './ui/dropdown-menu';
import { FilePreviewModal, type PreviewableFile } from './FilePreviewModal';
import { PaperScraperModal, type ScraperSource } from './PaperScraperModal';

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
  onSave: (item: LibraryItem) => Promise<void>;
  categories: LibraryCategory[];
}) {
  const [mode, setMode] = useState<'link' | 'file'>('link');
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [why, setWhy] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [focused, setFocused] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const uploaded = useRef<{ file: File; id: string } | null>(null);
  const inFlight = useRef(false);

  async function saveItem() {
    if (inFlight.current || !user) return;
    const value = url.trim();
    const address = safeWebUrl(value) ?? (/^10\.\d{4,9}\/\S+$/i.test(value) ? `https://doi.org/${encodeURI(value)}` : null);
    const fileType = file && resourceFileType(file);
    if (mode === 'link' && !address) { setError('Enter a valid HTTP or HTTPS link, or a DOI.'); return; }
    if (mode === 'file' && !fileType) { setError('Choose a non-empty PDF, DOCX, or PPTX up to 20 MB.'); return; }
    inFlight.current = true;
    setSaving(true);
    setError('');
    try {
      const metadata = { why: why.trim() || undefined, tags: [], category: categoryId || undefined, bookmarked: false, linkedProjectIds: [], savedAt: new Date().toLocaleDateString() };
      if (mode === 'link' && address) {
        const domain = extractDomain(address);
        await onSave({ ...metadata, id: crypto.randomUUID(), type: 'link', url: address, title: title.trim() || domain, domain });
      } else if (file && fileType) {
        const fileId = uploaded.current?.file === file ? uploaded.current.id : await uploadFile(file, user.id);
        uploaded.current = { file, id: fileId };
        await onSave({ ...metadata, id: fileId, type: 'file', title: file.name, fileId, fileName: file.name, fileType });
      }
      setUrl(''); setTitle(''); setWhy(''); setCategoryId(''); setFile(null);
      uploaded.current = null;
      if (fileInputRef.current) fileInputRef.current.value = '';
      toast.success('Saved to library');
    } catch {
      setError('Couldn’t save the item. Retry to keep your changes.');
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <div className={`bg-white border rounded-2xl overflow-hidden transition-all ${focused ? 'border-blue-300 shadow-sm' : 'border-gray-200'}`}>
      <div className="flex border-b border-gray-100 px-3 pt-2.5 pb-0">
        {(['link', 'file'] as const).map(m => (
          <button
            key={m}
            disabled={saving}
            aria-pressed={mode === m}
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
              aria-label="Library link or DOI"
              onKeyDown={e => { if (e.key === 'Enter') void saveItem(); }}
              placeholder="Paste a URL or DOI…"
              className="w-full text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none"
              autoFocus
            />
            {url && (
              <input
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') void saveItem(); }}
                placeholder="Title (optional)"
                className="w-full text-xs text-gray-600 placeholder:text-gray-400 focus:outline-none border-t border-gray-100 pt-2"
              />
            )}
          </>
        ) : (
          <label className="block text-sm font-semibold">
            <span className="block">Choose a private PDF, DOCX, or PPTX up to 20 MB</span>
            <input ref={fileInputRef} type="file" accept=".pdf,.docx,.pptx" disabled={saving} className="min-h-11 w-full rounded-lg border border-input px-3 py-2"
              onChange={event => { setFile(event.target.files?.[0] ?? null); uploaded.current = null; setError(''); }} />
          </label>
        )}

        <input
          type="text"
          value={why}
          onChange={e => setWhy(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={e => { if (e.key === 'Enter') void saveItem(); }}
          placeholder="Why is this relevant? (optional)"
          className="w-full text-xs text-gray-500 placeholder:text-gray-400 focus:outline-none border-t border-gray-100 pt-2 italic"
        />

        {error && <p role="alert" className="text-sm text-foreground">{error}</p>}
        <div className="flex flex-wrap items-end justify-between gap-2 border-t border-border pt-2">
          <label className="min-w-0 text-sm font-semibold">
            <span className="block">Category</span>
            <select value={categoryId} disabled={saving} onChange={event => setCategoryId(event.target.value)} className="min-h-11 max-w-full rounded-lg border border-input bg-input-background px-2 text-sm">
              <option value="">No category</option>
              {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </label>
          <button type="button" onClick={() => void saveItem()} disabled={saving || (mode === 'link' ? !url.trim() : !file)}
            className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:bg-muted disabled:text-muted-foreground">
            {saving ? 'Saving…' : 'Save'}
          </button>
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
  onProjectToggle,
  onPreview,
  onExtract,
}: {
  item: LibraryItem;
  query: string;
  categories: LibraryCategory[];
  allProjects: ResearchProject[];
  onBookmark: (id: string) => void;
  onDelete: (id: string) => void;
  onCategoryChange: (id: string, categoryId: string | undefined) => void;
  onProjectToggle: (id: string, projectId: number) => void;
  onPreview: (item: LibraryItem) => void;
  onExtract: (item: LibraryItem) => void;
}) {
  const [downloading, setDownloading] = useState(false);
  const navigate = useNavigate();

  const linkedIds = item.linkedProjectIds ?? [];
  const linkedProjects = allProjects.filter(p => linkedIds.includes(p.id));
  const assignedCat = categories.find(c => c.id === item.category);
  const href = safeWebUrl(item.url ?? '');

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
          {href && (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={e => e.stopPropagation()}
              className="grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              aria-label={`Open ${item.title} in a new tab`}
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          {item.fileId && (
            <div className="flex shrink-0 items-center gap-0.5">
              {(!item.fileType || ['PDF', 'DOCX'].includes(item.fileType.toUpperCase())) && (
                <button
                  type="button"
                  onClick={() => onExtract(item)}
                  aria-label={`Extract chapters from ${item.title}`}
                  title="Extract chapters (Paper Scraper)"
                  className="grid size-11 shrink-0 place-items-center rounded-lg text-accent-foreground hover:bg-accent"
                >
                  <Scissors className="size-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onPreview(item)}
                aria-label={`View ${item.title}`}
                title="View document"
                className="grid size-11 shrink-0 place-items-center rounded-lg text-accent-foreground hover:bg-accent"
              >
                <Eye className="size-4" aria-hidden="true" />
              </button>
              <button type="button" disabled={downloading} onClick={async () => {
                setDownloading(true);
                try { await downloadPrivateFile(item.fileId!, item.fileName ?? item.title); }
                catch { toast.error('Couldn’t download the file. Try again.'); }
                finally { setDownloading(false); }
              }} aria-label={`Download ${item.title}`} title="Download original" className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-accent"><Download className="size-4" aria-hidden="true" /></button>
            </div>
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
          {item.type === 'file' && !item.fileId && <span className="text-sm text-muted-foreground">File not stored</span>}
          {linkedProjects.map(p => (
            <button
              key={p.id}
              onClick={() => navigate(`/project/${p.id}`)}
              className="min-h-11 rounded-md bg-accent px-2 text-sm text-accent-foreground hover:underline"
            >
              {p.title}
            </button>
          ))}
          {item.tags.map(tag => (
            <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">#{tag}</span>
          ))}
          <span className="text-[10px] text-gray-400">{item.savedAt}</span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button
          onClick={() => onBookmark(item.id)}
          className="grid size-11 place-items-center rounded-lg text-accent-foreground hover:bg-accent"
          aria-label={`Bookmark ${item.title}`}
          aria-pressed={item.bookmarked}
        >
          {item.bookmarked ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label={`Actions for ${item.title}`} className="grid size-11 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"><MoreHorizontal className="size-4" aria-hidden="true" /></button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60 max-w-[calc(100vw-1rem)]">
            <DropdownMenuLabel>Move to category</DropdownMenuLabel>
            {categories.map(category => <DropdownMenuItem key={category.id} className="min-h-11"
              onSelect={() => onCategoryChange(item.id, category.id)}>
              <span className={`size-2 rounded-full ${CAT_STYLES[category.colorKey].dot}`} aria-hidden="true" />
              <span className="wrap-anywhere">{category.name}</span>
              {item.category === category.id && <Check className="ml-auto size-4" aria-label="Selected category" />}
            </DropdownMenuItem>)}
            <DropdownMenuItem className="min-h-11" onSelect={() => onCategoryChange(item.id, undefined)}>No category</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Link to project</DropdownMenuLabel>
            {!allProjects.length && <DropdownMenuItem disabled>No projects available</DropdownMenuItem>}
            {allProjects.map(project => <DropdownMenuCheckboxItem key={project.id} checked={linkedIds.includes(project.id)} className="min-h-11 wrap-anywhere"
              onSelect={event => event.preventDefault()} onCheckedChange={() => onProjectToggle(item.id, project.id)}>{project.title}</DropdownMenuCheckboxItem>)}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="min-h-11" variant="destructive" onSelect={() => onDelete(item.id)}>
              <Trash2 className="size-4" /> Remove from library
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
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
              <div className={`w-5 h-5 rounded-md flex items-center justify-center flex-none ${s.iconBg} dark:bg-accent`}>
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
            <div className="flex flex-wrap items-center gap-1">
              {CAT_COLOR_KEYS.map(key => (
                <button
                  key={key}
                  onClick={() => onNewCatColor(key)}
                  aria-label={`${key} category color`}
                  aria-pressed={newCatColor === key}
                  className={`grid size-11 place-items-center rounded-md ${newCatColor === key ? 'border border-ring bg-accent' : 'hover:bg-muted'}`}
                ><span className={`size-3 rounded-full ${CAT_STYLES[key].dot}`} aria-hidden="true" /></button>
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
  const [previewFile, setPreviewFile] = useState<PreviewableFile | null>(null);
  const [scraperSource, setScraperSource] = useState<ScraperSource | null>(null);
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

  const handleSave = (item: LibraryItem) => setItems(prev => prev.some(value => value.id === item.id) ? prev : [item, ...prev]);
  const handleBookmark = (id: string) =>
    void setItems(prev => prev.map(i => i.id === id ? { ...i, bookmarked: !i.bookmarked } : i)).catch(() => {});
  const handleDelete = (id: string) => {
    void setItems(prev => prev.filter(i => i.id !== id)).then(() => toast.success('Removed from library')).catch(() => {});
  };
  const handleCategoryChange = (id: string, categoryId: string | undefined) =>
    void setItems(prev => prev.map(i => i.id === id ? { ...i, category: categoryId } : i)).catch(() => {});
  const handleProjectToggle = (id: string, projectId: number) => {
    void setItems(previous => previous.map(item => {
      if (item.id !== id) return item;
      const ids = item.linkedProjectIds ?? [];
      return { ...item, linkedProjectIds: ids.includes(projectId) ? ids.filter(value => value !== projectId) : [...ids, projectId] };
    })).catch(() => {});
  };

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
                    aria-label="Clear library search"
                    onClick={() => { setQuery(''); searchRef.current?.focus(); }}
                    className="absolute right-0 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:text-foreground"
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
                    <button aria-label="Clear category filter" onClick={() => setActiveCategoryId(null)} className="grid size-11 place-items-center rounded-lg hover:bg-muted">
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
                            onProjectToggle={handleProjectToggle}
                            onPreview={selected => {
                              if (!selected.fileId) return;
                              setPreviewFile({
                                fileId: selected.fileId,
                                title: selected.title,
                                fileType: selected.fileType,
                                fileName: selected.fileName,
                                subtitle: selected.savedAt ? `Saved ${selected.savedAt}` : undefined,
                              });
                            }}
                            onExtract={selected => {
                              if (!selected.fileId) return;
                              setScraperSource({
                                kind: 'library',
                                fileId: selected.fileId,
                                title: selected.title,
                                fileName: selected.fileName || selected.title,
                                fileType: selected.fileType || 'PDF',
                                libraryItemId: selected.id,
                              });
                            }}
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
      <FilePreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />
      <PaperScraperModal
        source={scraperSource}
        onClose={() => setScraperSource(null)}
        onImported={(projectId, fingerprint) => {
          if (scraperSource?.kind === 'library' && scraperSource.libraryItemId) {
            void setItems(prev =>
              prev.map(item =>
                item.id === scraperSource.libraryItemId
                  ? {
                      ...item,
                      sourceFingerprint: fingerprint,
                      linkedProjectIds: item.linkedProjectIds.includes(projectId)
                        ? item.linkedProjectIds
                        : [...item.linkedProjectIds, projectId],
                    }
                  : item,
              ),
            );
          }
        }}
      />
    </div>
  );
}
