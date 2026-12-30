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
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuSeparator,
} from './ui/dropdown-menu';
import {
  WorkspaceSectionHeader,
  WorkspaceEmptyState,
  FilterSegmentedBar,
  InlineMetaRow,
  WorkspaceSelect,
} from './ui/WorkspacePrimitives';
import { FilePreviewModal, type PreviewableFile } from './FilePreviewModal';
import { PaperScraperModal, type ScraperSource } from './PaperScraperModal';

// ─── color styles ─────────────────────────────────────────────────────────────

const CAT_STYLES: Record<CatColorKey, {
  rowActive: string;
  iconBg: string;
  iconColor: string;
  dot: string;
}> = {
  blue:   { rowActive: 'bg-accent text-accent-foreground',     iconBg: 'bg-accent',     iconColor: 'text-accent-foreground',    dot: 'bg-primary' },
  violet: { rowActive: 'bg-secondary text-secondary-foreground', iconBg: 'bg-secondary', iconColor: 'text-secondary-foreground', dot: 'bg-primary/70' },
  green:  { rowActive: 'bg-muted text-foreground',             iconBg: 'bg-muted',      iconColor: 'text-emerald-700 dark:text-emerald-400', dot: 'bg-emerald-700/80 dark:bg-emerald-400/80' },
  teal:   { rowActive: 'bg-muted text-foreground',             iconBg: 'bg-muted',      iconColor: 'text-secondary-foreground', dot: 'bg-muted-foreground' },
  amber:  { rowActive: 'bg-muted text-foreground',             iconBg: 'bg-muted',      iconColor: 'text-amber-700 dark:text-amber-400',     dot: 'bg-amber-700/80 dark:bg-amber-400/80' },
  rose:   { rowActive: 'bg-muted text-foreground',             iconBg: 'bg-muted',      iconColor: 'text-secondary-foreground', dot: 'bg-destructive/70' },
  slate:  { rowActive: 'bg-muted text-foreground',             iconBg: 'bg-muted',      iconColor: 'text-muted-foreground',     dot: 'bg-muted-foreground/70' },
};

// ─── helpers ─────────────────────────────────────────────────────────────────

function extractDomain(url: string) {
  try { return new URL(url).hostname.replace('www.', ''); } catch { return url; }
}

function typeIcon(type: LibraryItemType, fileType?: string) {
  if (type === 'link') return <Link2 className="h-4 w-4 text-primary" />;
  if (fileType === 'PDF') return <FileText className="h-4 w-4 text-red-600" />;
  if (fileType === 'DOCX') return <FileText className="h-4 w-4 text-blue-600" />;
  return <Paperclip className="h-4 w-4 text-muted-foreground" />;
}

function typeBg(type: LibraryItemType) {
  if (type === 'link') return 'bg-accent';
  if (type === 'paper') return 'bg-red-50';
  return 'bg-muted';
}

function highlight(text: string, query: string): React.ReactNode {
  if (!query.trim()) return text;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded bg-amber-100 px-0.5 text-amber-900">{text.slice(idx, idx + query.length)}</mark>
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
    <div className={`overflow-hidden rounded-xl border bg-card transition-colors ${focused ? 'border-primary/60' : 'border-border'}`}>
      <div className="flex border-b border-border bg-muted/40 px-3 pt-2">
        {(['link', 'file'] as const).map(m => (
          <button
            key={m}
            type="button"
            disabled={saving}
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
            className={`flex min-h-10 items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              mode === m
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {m === 'link' ? <Link2 className="h-3.5 w-3.5" /> : <Paperclip className="h-3.5 w-3.5" />}
            {m === 'link' ? 'URL / Paper link' : 'Upload file'}
          </button>
        ))}
      </div>

      <div className="space-y-2.5 p-4">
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
              className="min-h-10 w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            {url && (
              <input
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') void saveItem(); }}
                placeholder="Title (optional)"
                aria-label="Item title"
                className="min-h-10 w-full border-t border-border bg-transparent pt-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
            )}
          </>
        ) : (
          <label className="block space-y-1.5 text-sm font-medium text-foreground">
            <span className="block">Choose a private PDF, DOCX, or PPTX up to 20 MB</span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.pptx"
              disabled={saving}
              className="min-h-11 w-full rounded-lg border border-input bg-input-background px-3 py-2 text-sm text-foreground file:mr-2.5 file:rounded-md file:border-0 file:bg-accent file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-accent-foreground"
              onChange={event => { setFile(event.target.files?.[0] ?? null); uploaded.current = null; setError(''); }}
            />
          </label>
        )}

        <input
          type="text"
          value={why}
          onChange={e => setWhy(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={e => { if (e.key === 'Enter') void saveItem(); }}
          aria-label="Relevance note"
          placeholder="Why is this relevant? (optional)"
          className="min-h-9 w-full border-t border-border bg-transparent pt-2 text-xs italic text-muted-foreground placeholder:text-muted-foreground/80 focus:outline-none"
        />

        {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
        <div className="flex flex-wrap items-end justify-between gap-3 border-t border-border pt-3">
          <div className="min-w-0 text-xs font-medium text-muted-foreground">
            <span className="mb-1 block">Category</span>
            <WorkspaceSelect
              value={categoryId}
              onValueChange={setCategoryId}
              disabled={saving}
              ariaLabel="Category"
              options={[
                { value: '', label: 'No category' },
                ...categories.map(category => ({ value: category.id, label: category.name })),
              ]}
              triggerClassName="min-h-10 w-full text-sm font-normal sm:min-w-44"
            />
          </div>
          <button
            type="button"
            onClick={() => void saveItem()}
            disabled={saving || (mode === 'link' ? !url.trim() : !file)}
            className="min-h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:bg-muted disabled:text-muted-foreground"
          >
            {saving ? 'Saving…' : 'Save to library'}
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
    <div className="group flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-muted/50">
      <div className={`mt-0.5 flex h-9 w-9 flex-none items-center justify-center rounded-lg ${typeBg(item.type)}`}>
        {typeIcon(item.type, item.fileType)}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-snug text-foreground">
              {highlight(item.title, query)}
            </p>
            {item.why && (
              <p className="mt-0.5 text-xs italic leading-relaxed text-muted-foreground">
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
              className="grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
              aria-label={`Open ${item.title} in a new tab`}
            >
              <ExternalLink className="h-4 w-4" />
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
                  className="grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                >
                  <Scissors className="size-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onPreview(item)}
                aria-label={`View ${item.title}`}
                title="View document"
                className="grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
              >
                <Eye className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={downloading}
                onClick={async () => {
                  setDownloading(true);
                  try { await downloadPrivateFile(item.fileId!, item.fileName ?? item.title); }
                  catch { toast.error('Couldn’t download the file. Try again.'); }
                  finally { setDownloading(false); }
                }}
                aria-label={`Download ${item.title}`}
                title="Download original"
                className="grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
              >
                <Download className="size-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <InlineMetaRow
            items={[
              assignedCat ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                  <span className={`size-2 rounded-full ${CAT_STYLES[assignedCat.colorKey].dot}`} aria-hidden="true" />
                  {assignedCat.name}
                </span>
              ) : null,
              item.domain,
              item.fileType,
              item.type === 'file' && !item.fileId ? 'File not stored' : null,
              ...item.tags.map(tag => `#${tag}`),
              item.savedAt,
            ]}
          />
          {linkedProjects.map(p => (
            <button
              key={p.id}
              type="button"
              onClick={() => navigate(`/project/${p.id}`)}
              className="inline-flex min-h-8 items-center rounded-md bg-accent px-2.5 text-xs font-medium text-accent-foreground transition-colors hover:underline"
            >
              {p.title}
            </button>
          ))}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={() => onBookmark(item.id)}
          className="grid size-10 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          aria-label={`Bookmark ${item.title}`}
          aria-pressed={item.bookmarked}
        >
          {item.bookmarked ? <BookmarkCheck className="h-4 w-4 text-primary" /> : <Bookmark className="h-4 w-4" />}
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`Actions for ${item.title}`}
              className="grid size-10 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <MoreHorizontal className="size-4" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60 max-w-[calc(100vw-1rem)]">
            <DropdownMenuLabel>Move to category</DropdownMenuLabel>
            {categories.map(category => (
              <DropdownMenuItem
                key={category.id}
                className="min-h-10"
                onSelect={() => onCategoryChange(item.id, category.id)}
              >
                <span className={`size-2 rounded-full ${CAT_STYLES[category.colorKey].dot}`} aria-hidden="true" />
                <span className="wrap-anywhere">{category.name}</span>
                {item.category === category.id && <Check className="ml-auto size-4" aria-label="Selected category" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem className="min-h-10" onSelect={() => onCategoryChange(item.id, undefined)}>No category</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Link to project</DropdownMenuLabel>
            {!allProjects.length && <DropdownMenuItem disabled>No projects available</DropdownMenuItem>}
            {allProjects.map(project => (
              <DropdownMenuCheckboxItem
                key={project.id}
                checked={linkedIds.includes(project.id)}
                className="min-h-10 wrap-anywhere"
                onSelect={event => event.preventDefault()}
                onCheckedChange={() => onProjectToggle(item.id, project.id)}
              >
                {project.title}
              </DropdownMenuCheckboxItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="min-h-10" variant="destructive" onSelect={() => onDelete(item.id)}>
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
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <Folder className="h-4 w-4 text-muted-foreground" />
          <p className="text-xs font-semibold text-foreground">Categories</p>
        </div>
        {!showNewCat && (
          <button
            type="button"
            onClick={onShowNewCat}
            aria-label="Create new library category"
            title="New category"
            className="grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Plus className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="space-y-0.5 p-2">
        <button
          type="button"
          onClick={() => onSelectCategory(null)}
          aria-pressed={!activeCategoryId}
          className={`flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
            !activeCategoryId ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
        >
          <Library className="h-4 w-4 flex-none" />
          <span className={`flex-1 truncate text-xs ${!activeCategoryId ? 'font-semibold' : 'font-medium'}`}>
            All items
          </span>
          <span className="flex-none text-xs tabular-nums opacity-75">{totalCount}</span>
        </button>

        {categories.map(cat => {
          const s = CAT_STYLES[cat.colorKey];
          const count = itemCounts(cat.id);
          const isActive = activeCategoryId === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectCategory(isActive ? null : cat.id)}
              className={`flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                isActive ? s.rowActive : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              <span className={`size-2.5 flex-none rounded-full ${s.dot}`} aria-hidden="true" />
              <span className={`flex-1 truncate text-xs ${isActive ? 'font-semibold' : 'font-medium'}`}>
                {cat.name}
              </span>
              <span className="flex-none text-xs tabular-nums opacity-75">{count}</span>
            </button>
          );
        })}

        {uncatCount > 0 && (
          <button
            type="button"
            aria-pressed={activeCategoryId === 'uncategorized'}
            onClick={() => onSelectCategory(activeCategoryId === 'uncategorized' ? null : 'uncategorized')}
            className={`flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
              activeCategoryId === 'uncategorized'
                ? 'bg-accent text-accent-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            <Folder className="h-4 w-4 flex-none opacity-60" />
            <span className={`flex-1 truncate text-xs italic ${
              activeCategoryId === 'uncategorized' ? 'font-semibold' : 'font-medium'
            }`}>
              Uncategorized
            </span>
            <span className="flex-none text-xs tabular-nums opacity-75">{uncatCount}</span>
          </button>
        )}
      </div>

      {showNewCat && (
        <div className="border-t border-border bg-muted/30 p-3">
          <input
            autoFocus
            type="text"
            aria-label="New category name"
            value={newCatName}
            onChange={e => onNewCatName(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') onCreateCategory();
              if (e.key === 'Escape') onCancelNewCat();
            }}
            placeholder="Category name…"
            className="mb-2.5 min-h-9 w-full rounded-lg border border-input bg-input-background px-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-1">
            {CAT_COLOR_KEYS.map(key => (
              <button
                key={key}
                type="button"
                onClick={() => onNewCatColor(key)}
                aria-label={`${key} category color`}
                aria-pressed={newCatColor === key}
                className={`grid size-9 place-items-center rounded-md transition-colors ${
                  newCatColor === key ? 'border border-ring bg-accent' : 'hover:bg-muted'
                }`}
              >
                <span className={`size-3 rounded-full ${CAT_STYLES[key].dot}`} aria-hidden="true" />
              </button>
            ))}
          </div>
          <div className="mt-2.5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onCancelNewCat}
              className="min-h-9 rounded-lg px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onCreateCategory}
              disabled={!newCatName.trim()}
              className="min-h-9 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-40"
            >
              Add
            </button>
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

  const filterOptions = FILTERS
    .filter(f => f.key === 'all' || counts[f.key] > 0 || filter === f.key)
    .map(f => ({ value: f.key, label: f.label, count: counts[f.key] }));

  return (
    <div className="min-h-screen bg-background">
      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="space-y-6">
          <WorkspaceSectionHeader
            title="Personal Library"
            subtitle="Your private shelf of manuscripts, links, and source files — ready to preview or extract into chapters."
            count={items.length}
            serifTitle
          />

          <QuickSaveBar onSave={handleSave} categories={categories} />

          <div className="flex flex-col items-start gap-5 lg:flex-row">
            <div className="w-full min-w-0 flex-1 space-y-3.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  ref={searchRef}
                  type="text"
                  aria-label="Search personal library"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Search by title, notes, domain, or tags…"
                  className="min-h-11 w-full rounded-xl border border-input bg-card py-2.5 pl-10 pr-11 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear library search"
                    onClick={() => { setQuery(''); searchRef.current?.focus(); }}
                    className="absolute right-0 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <FilterSegmentedBar
                  label="Filter library items by type"
                  options={filterOptions}
                  value={filter}
                  onChange={setFilter}
                />

                {activeCategoryId && (
                  <div className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-accent pl-3 pr-1 text-xs font-medium text-accent-foreground">
                    <Folder className="h-3.5 w-3.5" />
                    <span>{activeCategoryId === 'uncategorized' ? 'Uncategorized' : activeCat?.name}</span>
                    <button
                      type="button"
                      aria-label="Clear category filter"
                      onClick={() => setActiveCategoryId(null)}
                      className="grid size-8 place-items-center rounded-md hover:bg-card/60"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {filtered.length === 0 ? (
                <WorkspaceEmptyState
                  icon={<Library className="h-5 w-5" />}
                  title={q ? 'No matching items' : activeCategoryId ? 'No items in this category' : 'Your library is empty'}
                  description={
                    q
                      ? `Nothing matched "${query}". Try different keywords or clear your filters.`
                      : activeCategoryId
                        ? 'Save links or files above and assign them to this category.'
                        : 'Save a paper link or upload a private PDF/DOCX manuscript to start building your shelf.'
                  }
                  action={
                    (q || activeCategoryId || filter !== 'all') ? (
                      <button
                        type="button"
                        onClick={() => { setQuery(''); setActiveCategoryId(null); setFilter('all'); }}
                        className="min-h-10 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                      >
                        Clear filters
                      </button>
                    ) : undefined
                  }
                />
              ) : (
                <div className="overflow-hidden rounded-xl border border-border bg-card">
                  <div className="flex items-center justify-between border-b border-border bg-muted/50 px-4 py-2.5">
                    <p className="text-xs font-semibold text-foreground">{listLabel}</p>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {filtered.length} item{filtered.length !== 1 ? 's' : ''}
                      {(q || filter !== 'all' || activeCategoryId) ? ' · filtered' : ''}
                    </span>
                  </div>
                  <div className="divide-y divide-border">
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

            <div className="w-full flex-none lg:w-56">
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
