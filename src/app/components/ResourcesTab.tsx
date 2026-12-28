import React, { useId, useState, useRef } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { FileText, Link2, ExternalLink, Filter, FileSpreadsheet, Archive, FlaskConical, Search, X, Upload, Download, Eye } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { RESOURCE_CATEGORIES, Resource } from '../data/resources';
import { useResources } from '../context/AppStore';
import { useCurrentUser } from '../context/CurrentUser';
import { useAuth } from '../context/AuthContext';
import { downloadPrivateFile, recordActivity as logActivity, safeWebUrl, uploadFile } from '../utils/api';
import { saveResourceFile, type ResourceUploadDraft } from '../utils/resourceUpload';
import { ReferenceChecker, type ReviewedLink } from './ReferenceChecker';
import { FilePreviewModal, type PreviewableFile } from './FilePreviewModal';

interface ResourcesTabProps {
  projectId: number;
}

const fileTypeConfig: Record<string, { color: string; bg: string; icon: React.ReactNode }> = {
  PDF:  { color: 'text-red-600',    bg: 'bg-red-50',    icon: <FileText className="w-4 h-4 text-red-400" /> },
  DOCX: { color: 'text-blue-600',   bg: 'bg-blue-50',   icon: <FileText className="w-4 h-4 text-blue-400" /> },
  XLSX: { color: 'text-green-600',  bg: 'bg-green-50',  icon: <FileSpreadsheet className="w-4 h-4 text-green-400" /> },
  PPTX: { color: 'text-orange-600', bg: 'bg-orange-50', icon: <FileText className="w-4 h-4 text-orange-400" /> },
  ZIP:  { color: 'text-gray-600',   bg: 'bg-gray-100',  icon: <Archive className="w-4 h-4 text-gray-400" /> },
  SAV:  { color: 'text-purple-600', bg: 'bg-purple-50', icon: <FlaskConical className="w-4 h-4 text-purple-400" /> },
};

function ResourceRow({ resource, query = '', onPreview }: { resource: Resource; query?: string; onPreview: (resource: Resource) => void }) {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const isLink = resource.type === 'link';
  const href = isLink ? safeWebUrl(resource.url) : null;
  const ft = resource.fileType ? fileTypeConfig[resource.fileType] : null;
  const icon = isLink
    ? <Link2 className="w-4 h-4 text-indigo-400" />
    : (ft?.icon ?? <FileText className="w-4 h-4 text-gray-400" />);
  const iconBg = isLink ? 'bg-indigo-50' : (ft?.bg ?? 'bg-gray-100');

  async function downloadFile() {
    if (!resource.fileId || downloading) return;
    setDownloading(true);
    setDownloadError('');
    try {
      await downloadPrivateFile(resource.fileId, resource.fileName || `research-file.${resource.fileType?.toLowerCase() ?? 'bin'}`);
    } catch {
      setDownloadError('Couldn’t download the file. Try again.');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="flex items-start gap-3 px-4 py-3.5 hover:bg-muted transition-colors">
      {/* Type icon */}
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-none mt-0.5 ${iconBg}`}>
        {icon}
      </div>

      {/* Main content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="wrap-anywhere text-sm font-semibold leading-snug text-foreground">
              {highlight(resource.title, query)}
            </p>
            {resource.description && (
              <p className="mt-0.5 wrap-anywhere text-sm leading-relaxed text-muted-foreground">
                {highlight(resource.description, query)}
              </p>
            )}
          </div>

          {/* Link open button */}
          {href && (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="grid size-11 shrink-0 place-items-center rounded-lg text-accent-foreground hover:bg-accent"
              aria-label={`Open ${resource.title} in a new tab`}
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          {isLink && !href && <span className="text-sm text-muted-foreground">Link unavailable</span>}
          {!isLink && (resource.fileId
            ? <div className="flex shrink-0 items-center gap-0.5">
                <button type="button" onClick={() => onPreview(resource)}
                  aria-label={`View ${resource.title}`} title="View document"
                  className="grid size-11 shrink-0 place-items-center rounded-lg text-accent-foreground hover:bg-accent">
                  <Eye className="size-4" aria-hidden="true" />
                </button>
                <button type="button" disabled={downloading} onClick={() => void downloadFile()}
                  aria-label={`${downloading ? 'Downloading' : 'Download'} ${resource.title}`} title="Download original"
                  className="grid size-11 shrink-0 place-items-center rounded-lg text-accent-foreground hover:bg-accent disabled:text-muted-foreground">
                  <Download className="size-4" aria-hidden="true" />
                </button>
              </div>
            : <span className="text-sm text-muted-foreground">File not stored</span>)}
        </div>
        {downloadError && <p role="alert" className="text-sm text-foreground">{downloadError}</p>}

        {/* Meta row */}
        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          {isLink ? (
            <span className="rounded bg-accent px-1.5 py-0.5 text-xs font-medium text-accent-foreground">Link</span>
          ) : resource.fileType ? (
            <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
              {resource.fileType}
            </span>
          ) : null}
          <span className="text-sm text-muted-foreground">
            Added by {resource.addedBy?.split(' ')[0] || 'Unknown'}{resource.addedAt && ` · ${resource.addedAt}`}
          </span>
        </div>
      </div>
    </div>
  );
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

const defaultLink = { url: '', title: '', category: RESOURCE_CATEGORIES[0], description: '' };
const defaultUpload = { title: '', category: RESOURCE_CATEGORIES[0], description: '', file: null as File | null };
const resourceControl = 'min-h-11 w-full rounded-lg border border-input bg-input-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground';

export function ResourcesTab({ projectId }: ResourcesTabProps) {
  const [resources, setResources, status, retry] = useResources(projectId);
  const { user } = useAuth();
  const [activeCategory, setActiveCategory] = useState('');
  const [query, setQuery] = useState('');
  const [checkerOpen, setCheckerOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState<PreviewableFile | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const currentUser = useCurrentUser();

  // Add-link modal state
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [savingLink, setSavingLink] = useState(false);
  const [linkError, setLinkError] = useState('');
  const [linkForm, setLinkForm] = useState(defaultLink);
  const linkTrigger = useRef<HTMLButtonElement>(null);
  const linkFieldId = useId();

  // Upload-file modal state
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadForm, setUploadForm] = useState(defaultUpload);
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const uploadAttempt = useRef<ResourceUploadDraft>({});
  const uploadInFlight = useRef(false);
  const uploadTrigger = useRef<HTMLButtonElement>(null);

  const all = Array.isArray(resources) ? resources : [];

  async function addLink(event: React.FormEvent) {
    event.preventDefault();
    if (savingLink) return;
    const url = safeWebUrl(linkForm.url);
    if (!url) {
      setLinkError('Enter a valid link starting with https:// or http://.');
      return;
    }
    const newResource: Resource = {
      id: crypto.randomUUID(), title: linkForm.title.trim() || new URL(url).hostname,
      type: 'link', url, category: linkForm.category, addedBy: currentUser.name,
      addedAt: new Date().toLocaleDateString(),
      description: linkForm.description.trim() || undefined,
    };
    setLinkError('');
    setSavingLink(true);
    try {
      await setResources(previous => [...previous, newResource]);
      setLinkModalOpen(false);
      toast.success('Link added');
      void logActivity(projectId, { type: 'resource', author: currentUser.name, initials: currentUser.initials, action: 'added a resource', detail: newResource.title });
    } catch {
      setLinkError('Could not save the link. Your changes are still here; try again.');
    } finally { setSavingLink(false); }
  }

  async function saveCheckedLinks(links: ReviewedLink[]) {
    const addedAt = new Date().toLocaleDateString();
    const additions = links.map(({ url, title }): Resource => ({
      id: crypto.randomUUID(), type: 'link', url, title, category: 'Related Literature', addedAt, addedBy: currentUser.name,
    }));
    await setResources(previous => {
      const known = new Set(previous.map(resource => resource.url));
      return [...previous, ...additions.filter(resource => {
        if (known.has(resource.url)) return false;
        known.add(resource.url);
        return true;
      })];
    });
  }

  async function submitUpload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = uploadForm.file;
    if (!file || !user || uploadInFlight.current) return;
    const owner = user.id;
    uploadInFlight.current = true;
    setUploading(true);
    setUploadError('');
    try {
      const resource = await saveResourceFile(uploadAttempt.current, file, {
        title: uploadForm.title.trim() || file.name,
        category: uploadForm.category,
        description: uploadForm.description.trim() || undefined,
        addedBy: currentUser.name,
        addedAt: new Date().toLocaleDateString(),
      }, {
        upload: value => uploadFile(value, owner),
        save: value => setResources(previous => previous.some(item => item.id === value.id) ? previous : [...previous, value]),
      });
      setUploadModalOpen(false);
      toast.success('File uploaded', { description: resource.title });
      void logActivity(projectId, { type: 'resource', author: currentUser.name, initials: currentUser.initials, action: 'uploaded a file', detail: resource.title });
    } catch (error) {
      setUploadError(uploadAttempt.current.fileId
        ? 'The file was stored, but the resource could not be saved. Retry to finish without uploading again.'
        : error instanceof Error ? error.message : 'Couldn’t upload the file. Try again.');
    } finally {
      uploadInFlight.current = false;
      setUploading(false);
    }
  }

  const q = query.trim().toLowerCase();

  const afterSearch = q
    ? all.filter(r =>
        r.title?.toLowerCase().includes(q) ||
        r.description?.toLowerCase().includes(q) ||
        r.category?.toLowerCase().includes(q) ||
        r.addedBy?.toLowerCase().includes(q)
      )
    : all;

  const filtered = activeCategory ? afterSearch.filter(r => (r.category || 'General Resources') === activeCategory) : afterSearch;

  const categories = [...new Set([...RESOURCE_CATEGORIES, ...all.map(resource => resource.category || 'General Resources')])];
  const counts = categories.reduce<Record<string, number>>((acc, c) => {
    acc[c] = afterSearch.filter(r => (r.category || 'General Resources') === c).length;
    return acc;
  }, {});

  // Group by category when showing all
  const grouped: Array<{ category: string; items: Resource[] }> = activeCategory
    ? [{ category: activeCategory, items: filtered }]
    : categories
        .map(c => ({ category: c, items: afterSearch.filter(r => (r.category || 'General Resources') === c) }))
        .filter(g => g.items.length > 0);

  return (
    <>
    <div className="space-y-4">
      {/* Search bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
        <input
          ref={searchRef}
          type="search"
          aria-label="Search project resources"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search resources by title, description, or category…"
          className="min-h-11 w-full rounded-xl border border-input bg-input-background py-2.5 pl-9 pr-12 text-sm text-foreground placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            onClick={() => { setQuery(''); searchRef.current?.focus(); }}
            aria-label="Clear resource search"
            className="absolute right-0 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:text-foreground"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        {status === 'ready' && <div className="flex items-center gap-2 flex-wrap">
          <Filter className="w-3.5 h-3.5 text-gray-400 flex-none" />
          <button
            onClick={() => setActiveCategory('')}
            aria-pressed={!activeCategory}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-all ${
              activeCategory === '' ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
            }`}
          >
            All <span className={`ml-1 ${activeCategory === '' ? 'opacity-70' : 'text-gray-400'}`}>{afterSearch.length}</span>
          </button>
          {categories.filter(c => counts[c] > 0 || c === activeCategory).map(c => (
            <button
              key={c}
              onClick={() => setActiveCategory(activeCategory === c ? '' : c)}
              aria-pressed={activeCategory === c}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-all whitespace-nowrap ${
                activeCategory === c ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
              }`}
            >
              {c} <span className={`ml-1 ${activeCategory === c ? 'opacity-70' : 'text-gray-400'}`}>{counts[c]}</span>
            </button>
          ))}
        </div>}

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setCheckerOpen(open => !open)} aria-expanded={checkerOpen} className="min-h-11 rounded-lg border border-input bg-card px-3 text-sm font-semibold hover:bg-muted">
            {checkerOpen ? 'Hide reference checker' : 'Check references'}
          </button>
          <button
            ref={linkTrigger}
            disabled={status !== 'ready'}
            onClick={() => { setLinkForm(defaultLink); setLinkError(''); setLinkModalOpen(true); }}
            className="flex min-h-11 items-center gap-1.5 rounded-lg border border-input bg-card px-3 text-sm hover:bg-muted disabled:text-muted-foreground"
          >
            <Link2 className="w-3 h-3" /> Add link
          </button>
          <button
            ref={uploadTrigger}
            disabled={status !== 'ready'}
            onClick={() => { uploadAttempt.current = {}; setUploadForm(defaultUpload); setUploadError(''); setUploadModalOpen(true); }}
            className="flex min-h-11 items-center gap-1.5 rounded-lg border border-input bg-card px-3 text-sm hover:bg-muted disabled:text-muted-foreground"
          >
            <Upload className="size-4" aria-hidden="true" /> Upload
          </button>
        </div>
      </div>

      {checkerOpen && <ReferenceChecker key={projectId} projectId={projectId} onSave={status === 'ready' ? saveCheckedLinks : undefined} />}

      {/* Grouped resource list */}
      {status === 'loading' ? (
        <p role="status" className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">Loading project resources…</p>
      ) : status === 'error' ? (
        <div className="space-y-3 rounded-xl border border-border bg-card p-4">
          <p role="alert" className="text-sm text-foreground">Couldn’t load project resources. Try again before adding links or files.</p>
          <button type="button" onClick={() => void retry().catch(() => {})} className="min-h-11 rounded-lg border border-input px-3 text-sm font-semibold hover:bg-muted">Retry</button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center mb-4">
            <Link2 className="w-5 h-5 text-gray-400" />
          </div>
          <h3 className="font-medium text-foreground mb-1">{q || activeCategory ? 'No results found' : 'No resources yet'}</h3>
          <p className="text-sm text-gray-400 max-w-xs">
            {q
              ? `Nothing matched "${query}". Try different keywords.`
              : activeCategory ? 'No resources in this category.' : 'Add files or external links you use for this research.'
            }
          </p>
          {(q || activeCategory) && (
            <button onClick={() => { setQuery(''); setActiveCategory(''); }} className="mt-3 min-h-11 px-3 text-sm font-semibold text-accent-foreground hover:underline">
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <AnimatePresence mode="popLayout">
            {grouped.map(group => (
              <motion.div
                key={group.category}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className="bg-white border border-gray-200 rounded-xl overflow-hidden"
              >
                {/* Category header */}
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-100 bg-gray-50/60">
                  <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                    {group.category}
                  </p>
                  <span className="text-[10px] text-gray-400">{group.items.length} item{group.items.length !== 1 ? 's' : ''}</span>
                </div>

                {/* Rows */}
                <div className="divide-y divide-gray-50">
                  {group.items.map(r => (
                    <ResourceRow
                      key={r.id}
                      resource={r}
                      query={query}
                      onPreview={item => {
                        if (!item.fileId) return;
                        setPreviewFile({
                          fileId: item.fileId,
                          title: item.title,
                          fileType: item.fileType,
                          fileName: item.fileName,
                          subtitle: [item.category, item.addedBy].filter(Boolean).join(' · '),
                          projectId,
                        });
                      }}
                    />
                  ))}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
    {/* Add-link modal */}
    <Dialog.Root open={linkModalOpen} onOpenChange={open => { if (!savingLink) setLinkModalOpen(open); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-card p-5 text-foreground shadow-xl"
          onCloseAutoFocus={event => { event.preventDefault(); linkTrigger.current?.focus(); }}
        >
          <Dialog.Title className="text-lg font-semibold">Add link</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted-foreground">Save a web page to this project’s resources.</Dialog.Description>
          <form onSubmit={addLink} className="mt-4 space-y-3">
            <fieldset disabled={savingLink} className="space-y-3">
              <div className="space-y-1">
                <label htmlFor={linkFieldId} className="block text-sm font-semibold">URL</label>
                <input id={linkFieldId} type="url" required value={linkForm.url} onChange={event => { setLinkError(''); setLinkForm(form => ({ ...form, url: event.target.value })); }} placeholder="https://…" className="min-h-11 w-full rounded-lg border border-input bg-input-background px-3 text-sm placeholder:text-muted-foreground" />
              </div>
              <label className="block space-y-1 text-sm">
                <span className="block font-semibold">Title</span>
                <input value={linkForm.title} onChange={event => setLinkForm(form => ({ ...form, title: event.target.value }))} placeholder="Uses the domain if left blank" className="min-h-11 w-full rounded-lg border border-input bg-input-background px-3 text-sm placeholder:text-muted-foreground" />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="block font-semibold">Category</span>
                <select value={linkForm.category} onChange={event => setLinkForm(form => ({ ...form, category: event.target.value }))} className="min-h-11 w-full rounded-lg border border-input bg-input-background px-3 text-sm">
                  {RESOURCE_CATEGORIES.map(category => <option key={category}>{category}</option>)}
                </select>
              </label>
              <label className="block space-y-1 text-sm">
                <span className="block font-semibold">Notes</span>
                <textarea value={linkForm.description} onChange={event => setLinkForm(form => ({ ...form, description: event.target.value }))} rows={2} className="min-h-11 w-full rounded-lg border border-input bg-input-background p-3 text-sm" />
              </label>
            </fieldset>
            {linkError && <p role="alert" className="text-sm font-semibold">{linkError}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Dialog.Close asChild><button type="button" disabled={savingLink} className="min-h-11 rounded-lg px-4 text-sm hover:bg-muted">Cancel</button></Dialog.Close>
              <button type="submit" disabled={savingLink} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:bg-muted disabled:text-muted-foreground">{savingLink ? 'Saving…' : 'Add link'}</button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>

    <Dialog.Root open={uploadModalOpen} onOpenChange={open => { if (!uploadInFlight.current) setUploadModalOpen(open); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-card p-5 text-foreground shadow-xl"
          onCloseAutoFocus={event => { event.preventDefault(); uploadTrigger.current?.focus(); }}
        >
          <Dialog.Title className="text-lg font-semibold">Upload a resource</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted-foreground">Add a private PDF, DOCX, or PPTX up to 20 MB.</Dialog.Description>
          <form onSubmit={submitUpload} className="mt-4 space-y-3">
            <fieldset disabled={uploading} className="space-y-3">
              <label className="block space-y-1 text-sm font-semibold">
                <span className="block">File</span>
                <input type="file" accept=".pdf,.docx,.pptx" required disabled={!!uploadAttempt.current.fileId}
                  className={`${resourceControl} file:mr-2 file:rounded-md file:border-0 file:bg-accent file:px-2 file:py-1 file:text-accent-foreground`}
                  onChange={event => {
                    const file = event.currentTarget.files?.[0] ?? null;
                    setUploadError('');
                    setUploadForm(form => ({ ...form, file }));
                  }} />
              </label>
              <label className="block space-y-1 text-sm font-semibold">
                <span className="block">Title</span>
                <input className={resourceControl} value={uploadForm.title} placeholder={uploadForm.file?.name || 'Uses the filename if left blank'}
                  onChange={event => setUploadForm(form => ({ ...form, title: event.target.value }))} />
              </label>
              <label className="block space-y-1 text-sm font-semibold">
                <span className="block">Category</span>
                <select className={resourceControl} value={uploadForm.category}
                  onChange={event => setUploadForm(form => ({ ...form, category: event.target.value }))}>
                  {RESOURCE_CATEGORIES.map(category => <option key={category}>{category}</option>)}
                </select>
              </label>
              <label className="block space-y-1 text-sm font-semibold">
                <span className="block">Notes</span>
                <textarea className={resourceControl} rows={2} value={uploadForm.description}
                  onChange={event => setUploadForm(form => ({ ...form, description: event.target.value }))} />
              </label>
            </fieldset>
            {uploadError && <p role="alert" className="text-sm font-semibold">{uploadError}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Dialog.Close asChild><button type="button" disabled={uploading} className="min-h-11 rounded-lg px-4 text-sm hover:bg-muted">Cancel</button></Dialog.Close>
              <button type="submit" disabled={uploading || !uploadForm.file}
                className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:bg-muted disabled:text-muted-foreground">
                {uploading ? 'Saving…' : uploadAttempt.current.fileId ? 'Retry save' : 'Upload'}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
    <FilePreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />
    </>
  );
}
