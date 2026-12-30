import React, { useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronDown,
  Download,
  ExternalLink,
  FileText,
  History,
  Link2,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Scissors,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import {
  UNIFIED_MANUSCRIPT_SECTION_ID,
  isCanonicalChapterSection,
  paperVersionLabel,
  type PaperSection,
  type PaperVersion,
} from '../data/paper';
import { usePaperSections } from '../context/AppStore';
import { AddVersionModal } from './AddVersionModal';
import { PaperScraperModal, type ScraperSource } from './PaperScraperModal';
import { useCurrentUser } from '../context/CurrentUser';
import { recordActivity as logActivity, safeWebUrl } from '../utils/api';
import { formatWorkspaceTimestamp } from '../utils/formatDate';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import {
  exportChapterMarkdown,
  getCanonicalChapters,
  getManuscriptCompositions,
  isCompositionStale,
  triggerTextDownload,
} from '../utils/manuscriptComposition';
import { UnifiedManuscriptView } from './UnifiedManuscriptView';

interface YourPaperTabProps {
  projectId: number;
  projectTitle?: string;
  shared?: boolean;
  initialView?: 'chapters' | 'manuscript';
}

function versionFormatLabel(version: PaperVersion): string {
  if (version.type === 'draft') return 'Workspace draft';
  if (version.type === 'link') return 'External link';
  return version.fileType || 'File';
}

interface SectionRowProps {
  section: PaperSection;
  projectId: number;
  canonicalIndex: number;
  canonicalCount: number;
  onAddVersion: (sectionId: string) => void;
  onRestore: (sectionId: string, version: PaperVersion) => void;
  onMoveCanonical: (sectionId: string, direction: -1 | 1) => void;
  onToggleInclude: (sectionId: string) => void;
  onRename: (sectionId: string, nextTitle: string) => Promise<void>;
  onDeleteCustom: (sectionId: string) => Promise<void>;
}

function SectionRow({
  section,
  projectId,
  canonicalIndex,
  canonicalCount,
  onAddVersion,
  onRestore,
  onMoveCanonical,
  onToggleInclude,
  onRename,
  onDeleteCustom,
}: SectionRowProps) {
  const [expanded, setExpanded] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(section.title);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const current = section.versions[0];
  const originalUrl = current?.type === 'link' ? safeWebUrl(current.url) : null;
  const history = section.versions.slice(1);
  const isEmpty = section.versions.length === 0;
  const isCanonical = isCanonicalChapterSection(section);
  const isCustom = section.sectionType === 'custom';
  const included = section.includeInManuscript !== false;
  const mapping = current?.sourceMapping ?? section.sourceMapping;
  const pageSpan =
    mapping?.startPage && mapping?.endPage
      ? mapping.startPage === mapping.endPage
        ? `p. ${mapping.startPage}`
        : `pp. ${mapping.startPage}–${mapping.endPage}`
      : null;

  const handleExportChapter = () => {
    if (!current || current.type !== 'draft') return;
    const slug =
      section.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 50) || 'chapter';
    triggerTextDownload(`${slug}-v${current.versionNumber}.md`, exportChapterMarkdown(section, current), 'text/markdown;charset=utf-8');
    toast.success(`Exported ${section.title} as Markdown`);
  };

  const submitRename = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = renameValue.trim();
    if (!trimmed || trimmed === section.title) {
      setRenaming(false);
      setRenameValue(section.title);
      return;
    }
    await onRename(section.id, trimmed);
    setRenaming(false);
  };

  return (
    <div className="border-b border-border last:border-0">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-4 py-3 transition-colors hover:bg-muted/35 sm:grid-cols-[auto_minmax(12rem,1.2fr)_minmax(0,1.4fr)_auto] sm:gap-x-4">
        {/* Format icon */}
        <div className="flex-none">
          {isEmpty ? (
            <FileText className="size-4 text-muted-foreground/50" aria-hidden="true" />
          ) : current?.type === 'link' ? (
            <Link2 className="size-4 text-primary" aria-hidden="true" />
          ) : (
            <FileText className="size-4 text-muted-foreground" aria-hidden="true" />
          )}
        </div>

        {/* Column 1: Chapter / section title */}
        <div className="min-w-0">
          {renaming ? (
            <form onSubmit={submitRename} className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                aria-label="Rename section"
                value={renameValue}
                onChange={e => setRenameValue(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Escape') {
                    setRenaming(false);
                    setRenameValue(section.title);
                  }
                }}
                autoFocus
                className="h-8 min-w-[10rem] flex-1 rounded-md border border-input bg-background px-2.5 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              />
              <button
                type="submit"
                disabled={!renameValue.trim()}
                className="min-h-8 rounded-md bg-primary px-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-45"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setRenaming(false);
                  setRenameValue(section.title);
                }}
                className="min-h-8 rounded-md px-2 text-xs text-muted-foreground hover:bg-muted"
              >
                Cancel
              </button>
            </form>
          ) : (
            <Link
              to={`/project/${projectId}/paper/${encodeURIComponent(section.id)}`}
              className={`inline-flex min-h-9 max-w-full items-center truncate rounded-md text-sm underline-offset-4 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring ${
                isEmpty ? 'font-medium text-muted-foreground' : 'font-semibold text-foreground'
              }`}
            >
              <span className="truncate">{section.title}</span>
            </Link>
          )}
        </div>

        {/* Column 2: Latest change note ("commit message") — desktop */}
        <p className="hidden min-w-0 truncate text-xs text-muted-foreground sm:block">
          {isEmpty ? (
            'No version yet'
          ) : current.changeNote ? (
            current.changeNote
          ) : (
            <span>
              {versionFormatLabel(current)}
              {pageSpan ? ` · ${pageSpan}` : ''}
              {isCanonical && !included ? ' · Excluded' : ''}
            </span>
          )}
        </p>

        {/* Column 3: Version / updated time + Upload + overflow menu */}
        <div className="flex shrink-0 items-center gap-1.5">
          {!isEmpty && (
            <span className="hidden text-xs tabular-nums text-muted-foreground lg:inline">
              {paperVersionLabel(current)} · {formatWorkspaceTimestamp(current.uploadedAt)}
            </span>
          )}

          {history.length > 0 && (
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded(p => !p)}
              className="inline-flex min-h-9 items-center gap-1 whitespace-nowrap rounded-md px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              aria-label={`Version history for ${section.title}`}
              title="Toggle version history"
            >
              <span className="tabular-nums">{history.length} older</span>
              <ChevronDown className={`size-3 transition-transform duration-150 ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onAddVersion(section.id)}
            className="grid size-9 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-ring"
            aria-label={`Upload version for ${section.title}`}
            title="Upload version"
          >
            <Upload className="size-4" aria-hidden="true" />
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={`More actions for ${section.title}`}
                className="grid size-9 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                <MoreHorizontal className="size-4" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              {history.length > 0 && (
                <DropdownMenuItem onSelect={() => setExpanded(p => !p)}>
                  <History className="size-4" aria-hidden="true" />
                  <span>{expanded ? 'Hide history' : `Version history (${history.length} older)`}</span>
                </DropdownMenuItem>
              )}
              {originalUrl && (
                <DropdownMenuItem asChild>
                  <a href={originalUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="size-4" aria-hidden="true" />
                    <span>Open original link</span>
                  </a>
                </DropdownMenuItem>
              )}
              {!isEmpty && current.type === 'draft' && (
                <DropdownMenuItem onSelect={handleExportChapter}>
                  <Download className="size-4" aria-hidden="true" />
                  <span>Export Markdown (.md)</span>
                </DropdownMenuItem>
              )}
              {isCanonical && !isEmpty && (
                <DropdownMenuItem onSelect={() => onToggleInclude(section.id)}>
                  <BookOpen className="size-4" aria-hidden="true" />
                  <span>{included ? 'Exclude from manuscript' : 'Include in manuscript'}</span>
                </DropdownMenuItem>
              )}
              {isCanonical && canonicalCount > 1 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem disabled={canonicalIndex <= 0} onSelect={() => onMoveCanonical(section.id, -1)}>
                    <ArrowUp className="size-4" aria-hidden="true" />
                    <span>Move up</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled={canonicalIndex >= canonicalCount - 1} onSelect={() => onMoveCanonical(section.id, 1)}>
                    <ArrowDown className="size-4" aria-hidden="true" />
                    <span>Move down</span>
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => {
                  setRenameValue(section.title);
                  setRenaming(true);
                }}
              >
                <Pencil className="size-4" aria-hidden="true" />
                <span>Rename section</span>
              </DropdownMenuItem>
              {isCustom && (
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onSelect={() => setConfirmDelete(true)}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  <span>Remove section</span>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Mobile compact meta row */}
        <div className="col-start-2 col-end-4 truncate text-xs text-muted-foreground sm:hidden">
          {isEmpty
            ? 'No version yet'
            : `${paperVersionLabel(current)} · ${formatWorkspaceTimestamp(current.uploadedAt)}${current.changeNote ? ` · ${current.changeNote}` : ''}`}
        </div>
      </div>

      {confirmDelete && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-destructive/20 bg-destructive/5 px-4 py-2.5 text-xs">
          <span className="font-medium text-destructive">Remove “{section.title}” from this paper?</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="min-h-8 rounded-md px-2.5 font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void onDeleteCustom(section.id).finally(() => setConfirmDelete(false))}
              className="min-h-8 rounded-md bg-destructive px-2.5 font-semibold text-destructive-foreground hover:opacity-90"
            >
              Remove
            </button>
          </div>
        </div>
      )}

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="mx-4 mb-3 overflow-hidden rounded-lg border border-border bg-muted/40">
              {history.map((v, i) => (
                <div
                  key={v.versionNumber}
                  className={`flex items-center gap-3 px-3 py-2.5 ${i < history.length - 1 ? 'border-b border-border' : ''}`}
                >
                  <div className="flex size-7 flex-none items-center justify-center rounded border border-border bg-card">
                    <span className="text-xs font-semibold tabular-nums text-muted-foreground">v{v.versionNumber}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground">{versionFormatLabel(v)}</span>
                      <span>· {paperVersionLabel(v)} · {formatWorkspaceTimestamp(v.uploadedAt)}</span>
                    </div>
                    {v.changeNote && (
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">{v.changeNote}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRestore(section.id, v)}
                    className="inline-flex min-h-9 flex-none items-center gap-1 whitespace-nowrap rounded-md border border-input bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    <RotateCcw className="size-3" aria-hidden="true" /> Restore
                  </button>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function YourPaperTab({
  projectId,
  projectTitle = 'Unified Manuscript',
  shared = false,
  initialView = 'chapters',
}: YourPaperTabProps) {
  const [sections, setSections, status, reload] = usePaperSections(projectId);
  const [viewMode, setViewMode] = useState<'chapters' | 'manuscript'>(initialView);
  const [modalOpen, setModalOpen] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [addingSection, setAddingSection] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [scraperSource, setScraperSource] = useState<ScraperSource | null>(null);
  const scrapeInputRef = React.useRef<HTMLInputElement>(null);
  const currentUser = useCurrentUser();

  React.useEffect(() => {
    setViewMode(initialView);
  }, [initialView]);

  const visibleSections = useMemo(
    () => sections.filter(s => s.id !== UNIFIED_MANUSCRIPT_SECTION_ID),
    [sections],
  );
  const canonicalChapters = useMemo(() => getCanonicalChapters(sections), [sections]);
  const compositions = useMemo(() => getManuscriptCompositions(sections), [sections]);
  const staleState = useMemo(
    () => isCompositionStale(compositions[0]?.compositionMeta, sections),
    [compositions, sections],
  );

  const activeSection = visibleSections.find(s => s.id === activeSectionId);
  const nextVersion = 1 + Math.max(0, ...(activeSection?.versions.map(v => v.versionNumber) ?? []));
  const filled = visibleSections.filter(s => s.versions.length > 0).length;
  const baselineFileVersion = useMemo(() => {
    const baseline = visibleSections.find(s => s.id === 'imported-research');
    const latest = baseline?.versions[0];
    if (
      latest?.type === 'file' &&
      latest.fileId &&
      ['PDF', 'DOCX'].includes((latest.fileType ?? '').toUpperCase())
    ) {
      return latest;
    }
    return undefined;
  }, [visibleSections]);

  const handleExtractChaptersClick = () => {
    if (baselineFileVersion?.fileId) {
      setScraperSource({
        kind: 'library',
        fileId: baselineFileVersion.fileId,
        title: baselineFileVersion.title || projectTitle,
        fileName: baselineFileVersion.title || `${projectTitle}.${(baselineFileVersion.fileType || 'pdf').toLowerCase()}`,
        fileType: baselineFileVersion.fileType || 'PDF',
      });
      return;
    }
    scrapeInputRef.current?.click();
  };

  const openModal = (sectionId: string) => {
    setActiveSectionId(sectionId);
    setModalOpen(true);
  };

  const handleAdd = async (version: PaperVersion) => {
    let versionNumber = version.versionNumber;
    await setSections(prev =>
      prev.map(s =>
        s.id === activeSectionId
          ? {
              ...s,
              versions: [
                {
                  ...version,
                  versionNumber: (versionNumber = 1 + Math.max(0, ...s.versions.map(v => v.versionNumber))),
                },
                ...s.versions,
              ],
            }
          : s,
      ),
    );
    toast.success(`v${versionNumber} added to ${activeSection?.title ?? 'section'}`);
    void logActivity(projectId, {
      type: 'upload',
      author: currentUser.name,
      initials: currentUser.initials,
      action: version.type === 'link' ? 'added a linked version' : 'uploaded a version',
      detail: `${activeSection?.title ?? 'section'} v${versionNumber}`,
    });
  };

  const handleRestore = (sectionId: string, version: PaperVersion) => {
    void setSections(prev =>
      prev.map(s => {
        if (s.id !== sectionId) return s;
        const latest = s.versions.find(v => v.versionNumber === version.versionNumber);
        if (!latest) throw new Error('This version is no longer available.');
        const others = s.versions.filter(v => v.versionNumber !== version.versionNumber);
        return { ...s, versions: [latest, ...others] };
      }),
    )
      .then(() => toast.success(`Restored to v${version.versionNumber}`))
      .catch(() => {});
  };

  const handleMoveCanonical = (sectionId: string, direction: -1 | 1) => {
    void setSections(prev => {
      const canonicalIds = getCanonicalChapters(prev).map(s => s.id);
      const fromPos = canonicalIds.indexOf(sectionId);
      const toPos = fromPos + direction;
      if (fromPos < 0 || toPos < 0 || toPos >= canonicalIds.length) return prev;
      const targetId = canonicalIds[toPos];
      const next = [...prev];
      const idxA = next.findIndex(s => s.id === sectionId);
      const idxB = next.findIndex(s => s.id === targetId);
      if (idxA < 0 || idxB < 0) return prev;
      [next[idxA], next[idxB]] = [next[idxB], next[idxA]];
      return next;
    }).catch(() => {});
  };

  const handleToggleInclude = (sectionId: string) => {
    void setSections(prev =>
      prev.map(s =>
        s.id === sectionId ? { ...s, includeInManuscript: s.includeInManuscript === false } : s,
      ),
    ).catch(() => {});
  };

  const handleAddCustomSection = async (event: React.FormEvent) => {
    event.preventDefault();
    const title = newSectionTitle.trim();
    if (!title) return;
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32);
    const id = `custom-${slug || 'section'}-${Date.now().toString(36)}`;
    try {
      await setSections(prev => {
        const unifiedIndex = prev.findIndex(s => s.id === UNIFIED_MANUSCRIPT_SECTION_ID);
        const created: PaperSection = {
          id,
          title,
          sectionType: 'custom',
          includeInManuscript: true,
          versions: [],
        };
        if (unifiedIndex >= 0) {
          const copy = [...prev];
          copy.splice(unifiedIndex, 0, created);
          return copy;
        }
        return [...prev, created];
      });
      setNewSectionTitle('');
      setAddingSection(false);
      toast.success(`Added section "${title}"`);
    } catch {
      toast.error('Could not add section.');
    }
  };

  const handleRenameSection = async (sectionId: string, nextTitle: string) => {
    try {
      await setSections(prev =>
        prev.map(s => (s.id === sectionId ? { ...s, title: nextTitle } : s)),
      );
      toast.success(`Renamed to "${nextTitle}"`);
    } catch {
      toast.error('Could not rename section.');
    }
  };

  const handleDeleteCustomSection = async (sectionId: string) => {
    const target = sections.find(s => s.id === sectionId);
    try {
      await setSections(prev => prev.filter(s => s.id !== sectionId));
      toast.success(`Removed "${target?.title ?? 'section'}"`);
    } catch {
      toast.error('Could not remove section.');
    }
  };

  if (status === 'loading') {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Loading paper sections…
      </p>
    );
  }
  if (status === 'error') {
    return (
      <div className="text-sm text-foreground">
        <p role="alert">Paper sections could not be loaded.</p>
        <button
          type="button"
          className="min-h-11 font-semibold text-primary underline"
          onClick={() => void reload().catch(() => toast.error('Paper sections could not be loaded.'))}
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top toolbar: Chapters / Unified Manuscript switcher + actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="tablist"
            aria-label="Paper view"
            className="inline-flex items-center rounded-lg border border-border bg-card p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'chapters'}
              onClick={() => setViewMode('chapters')}
              className={`inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm font-semibold transition-colors ${
                viewMode === 'chapters'
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <FileText className="size-3.5" aria-hidden="true" />
              Chapters
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'manuscript'}
              onClick={() => setViewMode('manuscript')}
              className={`inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm font-semibold transition-colors ${
                viewMode === 'manuscript'
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <BookOpen className="size-3.5" aria-hidden="true" />
              Unified Manuscript
              {staleState.stale && (
                <span className="ml-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                  · Out of date
                </span>
              )}
            </button>
          </div>

          <p className="text-xs tabular-nums text-muted-foreground">
            {filled} of {visibleSections.length} sections have content
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewMode === 'chapters' && (
            <>
              {!shared && (
                <>
                  <input
                    ref={scrapeInputRef}
                    type="file"
                    accept=".pdf,.docx"
                    className="sr-only"
                    aria-label="Choose a PDF or Word manuscript to extract chapters from"
                    onChange={event => {
                      const picked = event.target.files?.[0];
                      event.target.value = '';
                      if (picked) {
                        setScraperSource({ kind: 'local', file: picked, title: projectTitle });
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleExtractChaptersClick}
                    title={
                      baselineFileVersion
                        ? `Detect and map chapters from ${baselineFileVersion.title || 'Original research'}`
                        : 'Upload a full PDF or DOCX manuscript to extract Chapters 1–5'
                    }
                    className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-input bg-card px-3 text-sm font-medium text-foreground hover:bg-muted"
                  >
                    <Scissors className="size-3.5" aria-hidden="true" /> Extract chapters
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setAddingSection(prev => !prev)}
                className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-input bg-card px-3 text-sm font-medium text-foreground hover:bg-muted"
              >
                <Plus className="size-3.5" aria-hidden="true" /> Add section
              </button>
              <button
                type="button"
                onClick={() => {
                  const first = visibleSections[0];
                  if (first) openModal(first.id);
                }}
                className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <Upload className="size-3.5" aria-hidden="true" /> Upload version
              </button>
            </>
          )}
        </div>
      </div>

      {viewMode === 'chapters' ? (
        <>
          {addingSection && (
            <form
              onSubmit={handleAddCustomSection}
              className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3"
            >
              <label htmlFor="new-paper-section-title" className="sr-only">
                New section title
              </label>
              <input
                id="new-paper-section-title"
                type="text"
                value={newSectionTitle}
                onChange={event => setNewSectionTitle(event.target.value)}
                placeholder="e.g., Chapter 6: Recommendations or Appendix A"
                className="h-10 min-w-[14rem] flex-1 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                autoFocus
              />
              <button
                type="submit"
                disabled={!newSectionTitle.trim()}
                className="min-h-10 rounded-md bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-45"
              >
                Create section
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingSection(false);
                  setNewSectionTitle('');
                }}
                className="min-h-10 rounded-md px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                Cancel
              </button>
            </form>
          )}

          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="hidden grid-cols-[auto_minmax(12rem,1.2fr)_minmax(0,1.4fr)_auto] items-center gap-x-4 border-b border-border bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground sm:grid">
              <span className="size-4" aria-hidden="true" />
              <span>Chapter / section</span>
              <span>Latest change</span>
              <span>Version &amp; actions</span>
            </div>
            {visibleSections.map(section => {
              const canonicalIndex = canonicalChapters.findIndex(c => c.id === section.id);
              return (
                <SectionRow
                  key={section.id}
                  section={section}
                  projectId={projectId}
                  canonicalIndex={canonicalIndex}
                  canonicalCount={canonicalChapters.length}
                  onAddVersion={openModal}
                  onRestore={handleRestore}
                  onMoveCanonical={handleMoveCanonical}
                  onToggleInclude={handleToggleInclude}
                  onRename={handleRenameSection}
                  onDeleteCustom={handleDeleteCustomSection}
                />
              );
            })}
          </div>
        </>
      ) : (
        <UnifiedManuscriptView
          projectId={projectId}
          projectTitle={projectTitle}
          sections={sections}
          authorName={currentUser.name}
          onSaveSections={setSections}
          onMoveCanonicalChapter={handleMoveCanonical}
          onToggleInclude={handleToggleInclude}
        />
      )}

      {activeSection && (
        <AddVersionModal
          isOpen={modalOpen}
          sectionTitle={activeSection.title}
          nextVersion={nextVersion}
          onClose={() => setModalOpen(false)}
          onAdd={handleAdd}
          allowUpload={!shared}
          sectionOptions={visibleSections.map(s => ({ id: s.id, title: s.title }))}
          selectedSectionId={activeSection.id}
          onSectionChange={setActiveSectionId}
        />
      )}
      <PaperScraperModal
        source={scraperSource}
        defaultProjectId={projectId}
        onClose={() => setScraperSource(null)}
        onImported={() => {
          void reload().catch(() => {});
        }}
      />
    </div>
  );
}
