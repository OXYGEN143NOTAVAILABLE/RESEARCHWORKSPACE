import React, { useId, useState, useRef } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { FileText, Link2, ExternalLink, FileSpreadsheet, Archive, FlaskConical, Search, X, Upload, Download, Eye, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { RESOURCE_CATEGORIES, Resource } from '../data/resources';
import { usePaperSections, useProjectTrash, useResources } from '../context/AppStore';
import { useCurrentUser } from '../context/CurrentUser';
import { useAuth } from '../context/AuthContext';
import { downloadPrivateFile, recordActivity as logActivity, safeWebUrl, uploadFile } from '../utils/api';
import { saveResourceFile, type ResourceUploadDraft } from '../utils/resourceUpload';
import {
  removeTrashItem,
  restoreTrashedResource,
  restoreTrashedSection,
  restoreTrashedVersion,
  trashResource,
  type TrashItem,
} from '../utils/workspaceTrash';
import { ReferenceChecker, type ReviewedLink } from './ReferenceChecker';
import { FilePreviewModal, type PreviewableFile } from './FilePreviewModal';
import { TrashModal } from './TrashModal';
import { DrivePicker } from './DrivePicker';
import { FilterSegmentedBar, WorkspaceEmptyState, InlineMetaRow } from './ui/WorkspacePrimitives';

interface ResourcesTabProps {
  projectId: number;
}

const fileTypeConfig: Record<string, { bg: string; icon: React.ReactNode }> = {
  PDF:  { bg: 'bg-red-50',    icon: <FileText className="h-4 w-4 text-red-600" /> },
  DOCX: { bg: 'bg-blue-50',   icon: <FileText className="h-4 w-4 text-blue-600" /> },
  XLSX: { bg: 'bg-green-50',  icon: <FileSpreadsheet className="h-4 w-4 text-green-600" /> },
  PPTX: { bg: 'bg-orange-50', icon: <FileText className="h-4 w-4 text-orange-600" /> },
  ZIP:  { bg: 'bg-muted',     icon: <Archive className="h-4 w-4 text-muted-foreground" /> },
  SAV:  { bg: 'bg-accent',    icon: <FlaskConical className="h-4 w-4 text-accent-foreground" /> },
};

function ResourceRow({ resource, query = '', onPreview, onTrash }: { resource: Resource; query?: string; onPreview: (resource: Resource) => void; onTrash: (resource: Resource) => void }) {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const isLink = resource.type === 'link';
  const href = isLink ? safeWebUrl(resource.url) : null;
  const ft = resource.fileType ? fileTypeConfig[resource.fileType] : null;
  const icon = isLink
    ? <Link2 className="h-4 w-4 text-primary" />
    : (ft?.icon ?? <FileText className="h-4 w-4 text-muted-foreground" />);
  const iconBg = isLink ? 'bg-accent' : (ft?.bg ?? 'bg-muted');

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
    <div className="flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-muted/50">
      <div className={`mt-0.5 flex h-9 w-9 flex-none items-center justify-center rounded-lg ${iconBg}`}>
        {icon}
      </div>

      <div className="min-w-0 flex-1">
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

          <div className="flex shrink-0 items-center gap-0.5">
            {href && (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                aria-label={`Open ${resource.title} in a new tab`}
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            )}
            {isLink && !href && <span className="px-2 text-xs text-muted-foreground">Link unavailable</span>}
            {!isLink && (resource.fileId
              ? (
                <>
                  <button
                    type="button"
                    onClick={() => onPreview(resource)}
                    aria-label={`View ${resource.title}`}
                    title="View document"
                    className="grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                  >
                    <Eye className="size-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={downloading}
                    onClick={() => void downloadFile()}
                    aria-label={`${downloading ? 'Downloading' : 'Download'} ${resource.title}`}
                    title="Download original"
                    className="grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
                  >
                    <Download className="size-4" aria-hidden="true" />
                  </button>
                </>
              )
              : <span className="px-2 text-xs text-muted-foreground">File not stored</span>)}
            <button
              type="button"
              onClick={() => onTrash(resource)}
              aria-label={`Move ${resource.title} to Trash`}
              title="Move to Trash"
              className="grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        {downloadError && <p role="alert" className="mt-1 text-xs font-medium text-destructive">{downloadError}</p>}

        <InlineMetaRow
          className="mt-1.5"
          items={[
            isLink ? 'Web link' : resource.fileType,
            `Added by ${resource.addedBy?.split(' ')[0] || 'Unknown'}`,
            resource.addedAt,
          ]}
        />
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
      <mark className="rounded bg-amber-100 px-0.5 text-amber-900">{text.slice(idx, idx + query.length)}</mark>
      {text.slice(idx + query.length)}
    </>
  );
}

const defaultLink = { url: '', title: '', category: RESOURCE_CATEGORIES[0], description: '' };
const defaultUpload = { title: '', category: RESOURCE_CATEGORIES[0], description: '', file: null as File | null };
const resourceControl = 'min-h-11 w-full rounded-lg border border-input bg-input-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground';

export function ResourcesTab({ projectId }: ResourcesTabProps) {
  const [resources, setResources, status, retry] = useResources(projectId);
  const [, setSections] = usePaperSections(projectId);
  const [trashItems, setTrashItems] = useProjectTrash(projectId);
  const { user } = useAuth();
  const [activeCategory, setActiveCategory] = useState('');
  const [query, setQuery] = useState('');
  const [checkerOpen, setCheckerOpen] = useState(false);
  const [trashOpen, setTrashOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState<PreviewableFile | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const currentUser = useCurrentUser();

  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [savingLink, setSavingLink] = useState(false);
  const [linkError, setLinkError] = useState('');
  const [linkForm, setLinkForm] = useState(defaultLink);
  const linkTrigger = useRef<HTMLButtonElement>(null);
  const linkFieldId = useId();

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

  async function handleTrashResource(resource: Resource) {
    let createdTrash: TrashItem | null = null;
    try {
      await setResources(prev => {
        const result = trashResource(prev, resource.id, currentUser.name);
        createdTrash = result.item;
        return result.resources;
      });
      if (createdTrash) {
        const item = createdTrash;
        await setTrashItems(prev => [item, ...prev]);
        toast.success(`Moved "${resource.title}" to Trash`, {
          action: { label: 'View Trash', onClick: () => setTrashOpen(true) },
        });
        void logActivity(projectId, {
          type: 'resource',
          author: currentUser.name,
          initials: currentUser.initials,
          action: 'moved resource to Trash',
          detail: resource.title,
        });
      }
    } catch {
      toast.error('Could not move resource to Trash.');
    }
  }

  async function handleRestoreTrashItem(item: TrashItem) {
    try {
      if (item.kind === 'resource') {
        await setResources(prev => restoreTrashedResource(prev, item));
      } else if (item.kind === 'section') {
        await setSections(prev => restoreTrashedSection(prev, item));
      } else if (item.kind === 'version') {
        await setSections(prev => restoreTrashedVersion(prev, item));
      }
      await setTrashItems(prev => removeTrashItem(prev, item.id));
      toast.success(`Restored "${item.title}"`);
      void logActivity(projectId, {
        type: 'resource',
        author: currentUser.name,
        initials: currentUser.initials,
        action: `restored ${item.kind} from Trash`,
        detail: item.title,
      });
    } catch {
      toast.error('Could not restore item from Trash.');
    }
  }

  async function handleDeleteTrashPermanent(item: TrashItem) {
    try {
      await setTrashItems(prev => removeTrashItem(prev, item.id));
      toast.success(`Permanently removed "${item.title}"`);
    } catch {
      toast.error('Could not remove item from Trash.');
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

  const grouped: Array<{ category: string; items: Resource[] }> = activeCategory
    ? [{ category: activeCategory, items: filtered }]
    : categories
        .map(c => ({ category: c, items: afterSearch.filter(r => (r.category || 'General Resources') === c) }))
        .filter(g => g.items.length > 0);

  const filterOptions = [
    { value: '', label: 'All', count: afterSearch.length },
    ...categories
      .filter(c => counts[c] > 0 || c === activeCategory)
      .map(c => ({ value: c, label: c, count: counts[c] })),
  ];

  return (
    <>
      <div className="space-y-4">
        {/* Search bar */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            ref={searchRef}
            type="search"
            aria-label="Search project resources"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search resources by title, description, or category…"
            className="min-h-11 w-full rounded-xl border border-input bg-card py-2.5 pl-10 pr-12 text-sm text-foreground placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => { setQuery(''); searchRef.current?.focus(); }}
              aria-label="Clear resource search"
              className="absolute right-0 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {status === 'ready' && (
            <FilterSegmentedBar
              label="Filter project resources by category"
              options={filterOptions}
              value={activeCategory}
              onChange={setActiveCategory}
            />
          )}

          <div className="flex flex-wrap items-center gap-2">
            {trashItems.length > 0 && (
              <button
                type="button"
                onClick={() => setTrashOpen(true)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                <span>Trash</span>
                <span className="tabular-nums font-semibold text-foreground">{trashItems.length}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setCheckerOpen(open => !open)}
              aria-expanded={checkerOpen}
              className="min-h-10 rounded-lg border border-border bg-card px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              {checkerOpen ? 'Hide reference checker' : 'Check references'}
            </button>
            {status === 'ready' && (
              <DrivePicker
                mimeFilter="all"
                buttonLabel="From Drive"
                onPick={picked => {
                  const cleanUrl = safeWebUrl(picked.url);
                  if (!cleanUrl) return;
                  const newResource: Resource = {
                    id: crypto.randomUUID(),
                    type: 'link',
                    url: cleanUrl,
                    title: picked.title,
                    category: activeCategory || 'General Resources',
                    description: 'Linked from Google Drive',
                    addedBy: currentUser.name,
                    addedAt: new Date().toLocaleDateString(),
                  };
                  void setResources(prev => (prev.some(item => item.url === cleanUrl) ? prev : [...prev, newResource])).then(() => {
                    toast.success('Added from Google Drive', { description: picked.title });
                    void logActivity(projectId, {
                      type: 'resource',
                      author: currentUser.name,
                      initials: currentUser.initials,
                      action: 'linked a Google Drive file',
                      detail: picked.title,
                    });
                  });
                }}
              />
            )}
            <button
              ref={linkTrigger}
              type="button"
              disabled={status !== 'ready'}
              onClick={() => { setLinkForm(defaultLink); setLinkError(''); setLinkModalOpen(true); }}
              className="flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:text-muted-foreground"
            >
              <Link2 className="h-3.5 w-3.5" /> Add link
            </button>
            <button
              ref={uploadTrigger}
              type="button"
              disabled={status !== 'ready'}
              onClick={() => { uploadAttempt.current = {}; setUploadForm(defaultUpload); setUploadError(''); setUploadModalOpen(true); }}
              className="flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:bg-muted disabled:text-muted-foreground"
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
          <WorkspaceEmptyState
            tone="error"
            title="Couldn’t load project resources"
            description="Try again before adding links or files so your updates stay in sync."
            action={
              <button
                type="button"
                onClick={() => void retry().catch(() => {})}
                className="min-h-10 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
              >
                Retry
              </button>
            }
          />
        ) : filtered.length === 0 ? (
          <WorkspaceEmptyState
            icon={<Link2 className="h-5 w-5" />}
            title={q || activeCategory ? 'No matching resources' : 'No resources yet'}
            description={
              q
                ? `Nothing matched "${query}". Try different keywords.`
                : activeCategory
                  ? 'No resources saved in this category yet.'
                  : 'Add web links, bibliography sources, or private files used by your research team.'
            }
            action={
              (q || activeCategory) ? (
                <button
                  type="button"
                  onClick={() => { setQuery(''); setActiveCategory(''); }}
                  className="min-h-10 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
                >
                  Clear filters
                </button>
              ) : undefined
            }
          />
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
                  className="overflow-hidden rounded-xl border border-border bg-card"
                >
                  <div className="flex items-center justify-between border-b border-border bg-muted/50 px-4 py-2.5">
                    <p className="text-xs font-semibold text-foreground">{group.category}</p>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {group.items.length} item{group.items.length !== 1 ? 's' : ''}
                    </span>
                  </div>

                  <div className="divide-y divide-border">
                    {group.items.map(r => (
                      <ResourceRow
                        key={r.id}
                        resource={r}
                        query={query}
                        onTrash={item => void handleTrashResource(item)}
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
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px]" />
          <Dialog.Content
            className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-card p-6 text-foreground shadow-xl"
            onCloseAutoFocus={event => { event.preventDefault(); linkTrigger.current?.focus(); }}
          >
            <Dialog.Title className="font-serif text-xl font-semibold">Add link</Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-muted-foreground">Save a web page to this project’s resources.</Dialog.Description>
            <form onSubmit={addLink} className="mt-4 space-y-3">
              <fieldset disabled={savingLink} className="space-y-3">
                <div className="space-y-1">
                  <label htmlFor={linkFieldId} className="block text-sm font-medium">URL</label>
                  <input id={linkFieldId} type="url" required value={linkForm.url} onChange={event => { setLinkError(''); setLinkForm(form => ({ ...form, url: event.target.value })); }} placeholder="https://…" className={resourceControl} />
                </div>
                <label className="block space-y-1 text-sm">
                  <span className="block font-medium">Title</span>
                  <input value={linkForm.title} onChange={event => setLinkForm(form => ({ ...form, title: event.target.value }))} placeholder="Uses the domain if left blank" className={resourceControl} />
                </label>
                <label className="block space-y-1 text-sm">
                  <span className="block font-medium">Category</span>
                  <select value={linkForm.category} onChange={event => setLinkForm(form => ({ ...form, category: event.target.value }))} className={resourceControl}>
                    {RESOURCE_CATEGORIES.map(category => <option key={category}>{category}</option>)}
                  </select>
                </label>
                <label className="block space-y-1 text-sm">
                  <span className="block font-medium">Notes</span>
                  <textarea value={linkForm.description} onChange={event => setLinkForm(form => ({ ...form, description: event.target.value }))} rows={2} className={resourceControl} />
                </label>
              </fieldset>
              {linkError && <p role="alert" className="text-sm font-medium text-destructive">{linkError}</p>}
              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <Dialog.Close asChild><button type="button" disabled={savingLink} className="min-h-10 rounded-lg px-4 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">Cancel</button></Dialog.Close>
                <button type="submit" disabled={savingLink} className="min-h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:bg-muted disabled:text-muted-foreground">{savingLink ? 'Saving…' : 'Add link'}</button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Upload-file modal */}
      <Dialog.Root open={uploadModalOpen} onOpenChange={open => { if (!uploadInFlight.current) setUploadModalOpen(open); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px]" />
          <Dialog.Content
            className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-card p-6 text-foreground shadow-xl"
            onCloseAutoFocus={event => { event.preventDefault(); uploadTrigger.current?.focus(); }}
          >
            <Dialog.Title className="font-serif text-xl font-semibold">Upload a resource</Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-muted-foreground">Add a private PDF, DOCX, or PPTX up to 20 MB.</Dialog.Description>
            <form onSubmit={submitUpload} className="mt-4 space-y-3">
              <fieldset disabled={uploading} className="space-y-3">
                <label className="block space-y-1 text-sm font-medium">
                  <span className="block">File</span>
                  <input
                    type="file"
                    accept=".pdf,.docx,.pptx"
                    required
                    disabled={!!uploadAttempt.current.fileId}
                    className={`${resourceControl} file:mr-2 file:rounded-md file:border-0 file:bg-accent file:px-2 file:py-1 file:text-xs file:font-medium file:text-accent-foreground`}
                    onChange={event => {
                      const file = event.currentTarget.files?.[0] ?? null;
                      setUploadError('');
                      setUploadForm(form => ({ ...form, file }));
                    }}
                  />
                </label>
                <label className="block space-y-1 text-sm font-medium">
                  <span className="block">Title</span>
                  <input className={resourceControl} value={uploadForm.title} placeholder={uploadForm.file?.name || 'Uses the filename if left blank'} onChange={event => setUploadForm(form => ({ ...form, title: event.target.value }))} />
                </label>
                <label className="block space-y-1 text-sm font-medium">
                  <span className="block">Category</span>
                  <select className={resourceControl} value={uploadForm.category} onChange={event => setUploadForm(form => ({ ...form, category: event.target.value }))}>
                    {RESOURCE_CATEGORIES.map(category => <option key={category}>{category}</option>)}
                  </select>
                </label>
                <label className="block space-y-1 text-sm font-medium">
                  <span className="block">Notes</span>
                  <textarea className={resourceControl} rows={2} value={uploadForm.description} onChange={event => setUploadForm(form => ({ ...form, description: event.target.value }))} />
                </label>
              </fieldset>
              {uploadError && <p role="alert" className="text-sm font-medium text-destructive">{uploadError}</p>}
              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <Dialog.Close asChild><button type="button" disabled={uploading} className="min-h-10 rounded-lg px-4 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">Cancel</button></Dialog.Close>
                <button
                  type="submit"
                  disabled={uploading || !uploadForm.file}
                  className="min-h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:bg-muted disabled:text-muted-foreground"
                >
                  {uploading ? 'Saving…' : uploadAttempt.current.fileId ? 'Retry save' : 'Upload'}
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <FilePreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />
      <TrashModal
        open={trashOpen}
        onClose={() => setTrashOpen(false)}
        items={trashItems}
        onRestore={handleRestoreTrashItem}
        onDeletePermanent={handleDeleteTrashPermanent}
        onEmptyTrash={async () => {
          await setTrashItems(() => []);
          toast.success('Trash emptied');
        }}
      />
    </>
  );
}
