import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  FilePenLine,
  FileText,
  GitCompareArrows,
  Globe,
  Link2,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Scissors,
  Trash2,
  Upload,
  X,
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
import { usePaperSections, useProjectTrash, useResources } from '../context/AppStore';
import { AddVersionModal } from './AddVersionModal';
import { PaperScraperModal, type ScraperSource } from './PaperScraperModal';
import { TrashModal } from './TrashModal';
import { useCurrentUser } from '../context/CurrentUser';
import { recordActivity as logActivity, safeWebUrl } from '../utils/api';
import {
  exportChapterMarkdown,
  getCanonicalChapters,
  getManuscriptCompositions,
  isCompositionStale,
  triggerTextDownload,
} from '../utils/manuscriptComposition';
import {
  removeTrashItem,
  restoreTrashedResource,
  restoreTrashedSection,
  restoreTrashedVersion,
  trashSection,
  trashVersion,
  type TrashItem,
} from '../utils/workspaceTrash';
import { UnifiedManuscriptView } from './UnifiedManuscriptView';
import { InlineMetaRow } from './ui/WorkspacePrimitives';

interface YourPaperTabProps {
  projectId: number;
  projectTitle?: string;
  shared?: boolean;
  initialView?: 'chapters' | 'manuscript';
}

function versionFormatLabel(version: PaperVersion): string {
  if (version.type === 'draft') return 'Draft';
  if (version.type === 'link') return 'Link';
  return version.fileType || 'File';
}

function shortDate(raw: string): string {
  const parsed = Date.parse(raw);
  if (!Number.isFinite(parsed)) return raw;
  return new Date(parsed).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

interface SectionRowProps {
  section: PaperSection;
  projectId: number;
  canonicalIndex: number;
  canonicalCount: number;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onAddVersion: (sectionId: string) => void;
  onRestore: (sectionId: string, version: PaperVersion) => void;
  onMoveCanonical: (sectionId: string, direction: -1 | 1) => void;
  onToggleInclude: (sectionId: string) => void;
  onRenameSection: (sectionId: string, nextTitle: string) => Promise<void>;
  onTrashSection: (sectionId: string) => Promise<void>;
  onTrashVersion: (sectionId: string, version: PaperVersion) => Promise<void>;
}

function SectionRow({
  section,
  projectId,
  canonicalIndex,
  canonicalCount,
  menuOpen,
  onToggleMenu,
  onCloseMenu,
  onAddVersion,
  onRestore,
  onMoveCanonical,
  onToggleInclude,
  onRenameSection,
  onTrashSection,
  onTrashVersion,
}: SectionRowProps) {
  const [expanded, setExpanded] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [draftTitle, setDraftTitle] = useState(section.title);
  const menuRef = useRef<HTMLDivElement>(null);

  const current = section.versions[0];
  const originalUrl = current?.type === 'link' ? safeWebUrl(current.url) : null;
  const history = section.versions.slice(1);
  const isEmpty = section.versions.length === 0;
  const isCanonical = isCanonicalChapterSection(section);
  const included = section.includeInManuscript !== false;
  const mapping = current?.sourceMapping ?? section.sourceMapping;
  const pageSpan =
    mapping?.startPage && mapping?.endPage
      ? mapping.startPage === mapping.endPage
        ? `p. ${mapping.startPage}`
        : `pp. ${mapping.startPage}–${mapping.endPage}`
      : null;

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onCloseMenu();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseMenu();
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen, onCloseMenu]);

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

  const commitRename = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = draftTitle.trim();
    if (!cleaned || cleaned === section.title) {
      setRenaming(false);
      setDraftTitle(section.title);
      return;
    }
    await onRenameSection(section.id, cleaned);
    setRenaming(false);
  };

  const sectionUrl = `/project/${projectId}/paper/${encodeURIComponent(section.id)}`;
  const compareLatestUrl = history.length > 0
    ? `${sectionUrl}?compare=${history[0].versionNumber}`
    : undefined;

  const commitSummary = current
    ? (current.changeNote?.trim() || `${versionFormatLabel(current)} by ${current.uploadedBy?.split(' ')[0] || 'member'}`)
    : null;

  return (
    <div className="border-b border-border last:border-0">
      <div className="grid grid-cols-1 items-center gap-x-4 gap-y-2 px-4 py-3 transition-colors hover:bg-muted/35 md:grid-cols-[minmax(0,2.1fr)_minmax(0,2.1fr)_minmax(0,1.2fr)_5.5rem]">
        {/* Column 1: Chapter */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex-none">
            {isEmpty ? (
              <div className="flex size-8 items-center justify-center rounded-lg border border-dashed border-border text-muted-foreground">
                <Plus className="size-3.5" aria-hidden="true" />
              </div>
            ) : current?.type === 'link' ? (
              <div className="flex size-8 items-center justify-center rounded-lg bg-accent text-primary">
                <Link2 className="size-4" aria-hidden="true" />
              </div>
            ) : (
              <div className="flex size-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <FileText className="size-4" aria-hidden="true" />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            {renaming ? (
              <form onSubmit={commitRename} className="flex items-center gap-1.5">
                <label htmlFor={`rename-${section.id}`} className="sr-only">
                  Rename {section.title}
                </label>
                <input
                  id={`rename-${section.id}`}
                  type="text"
                  value={draftTitle}
                  onChange={e => setDraftTitle(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Escape') {
                      setRenaming(false);
                      setDraftTitle(section.title);
                    }
                  }}
                  autoFocus
                  className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-2.5 text-sm font-medium text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                />
                <button
                  type="submit"
                  aria-label="Save section name"
                  className="grid size-9 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground hover:opacity-90"
                >
                  <Check className="size-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRenaming(false);
                    setDraftTitle(section.title);
                  }}
                  aria-label="Cancel rename"
                  className="grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </form>
            ) : (
              <>
                <Link
                  to={sectionUrl}
                  className={`block truncate text-sm font-semibold underline-offset-4 hover:text-primary hover:underline ${
                    isEmpty ? 'text-muted-foreground' : 'text-foreground'
                  }`}
                >
                  {section.title}
                </Link>
                {(pageSpan || (isCanonical && !included) || section.id === 'imported-research') && (
                  <InlineMetaRow
                    className="mt-0.5"
                    items={[
                      section.id === 'imported-research' ? 'Source baseline' : null,
                      pageSpan,
                      isCanonical && !included ? 'Excluded from manuscript' : null,
                    ]}
                  />
                )}
              </>
            )}
          </div>
        </div>

        {/* Column 2: Latest change note (GitHub commit message slot) */}
        <div className="min-w-0 pl-11 md:pl-0">
          {commitSummary ? (
            <p className="truncate text-xs text-muted-foreground" title={commitSummary}>
              {commitSummary}
            </p>
          ) : (
            <p className="text-xs italic text-muted-foreground/80">No versions yet</p>
          )}
        </div>

        {/* Column 3: Version & updated time */}
        <div className="flex items-center justify-between gap-2 pl-11 md:justify-start md:pl-0">
          {current ? (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums text-muted-foreground">
              <span className="font-mono font-semibold text-foreground">v{current.versionNumber}</span>
              <span aria-hidden="true">·</span>
              <span>{shortDate(current.uploadedAt)}</span>
              {history.length > 0 && (
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setExpanded(prev => !prev)}
                  className="inline-flex min-h-8 items-center gap-0.5 rounded-md px-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-label={`Toggle ${section.versions.length} versions for ${section.title}`}
                >
                  <span>({section.versions.length})</span>
                  <ChevronDown
                    className={`size-3.5 transition-transform duration-150 ${expanded ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>
          ) : (
            <span className="text-xs tabular-nums text-muted-foreground">—</span>
          )}
        </div>

        {/* Column 4: Calm 2-control action cluster (Upload + Overflow Menu) */}
        <div className="flex items-center justify-end gap-1 pl-11 md:pl-0">
          <button
            type="button"
            onClick={() => onAddVersion(section.id)}
            aria-label={`Upload version for ${section.title}`}
            title={isEmpty ? 'Add first version' : 'Upload new version'}
            className="grid size-10 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            <Upload className="size-4" aria-hidden="true" />
          </button>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={`More actions for ${section.title}`}
              title="Chapter actions"
              onClick={onToggleMenu}
              className={`grid size-10 place-items-center rounded-lg transition-colors ${
                menuOpen
                  ? 'bg-muted text-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              <MoreHorizontal className="size-4" aria-hidden="true" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                aria-label={`Actions for ${section.title}`}
                className="absolute right-0 z-30 mt-1 w-56 overflow-hidden rounded-xl border border-border bg-card py-1.5 shadow-lg"
              >
                <Link
                  role="menuitem"
                  to={sectionUrl}
                  onClick={onCloseMenu}
                  className="flex min-h-9 w-full items-center gap-2.5 px-3.5 text-xs font-medium text-foreground hover:bg-muted"
                >
                  <FileText className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  {isEmpty ? 'Open & write draft' : 'Open chapter'}
                </Link>

                {compareLatestUrl && (
                  <Link
                    role="menuitem"
                    to={compareLatestUrl}
                    onClick={onCloseMenu}
                    className="flex min-h-9 w-full items-center gap-2.5 px-3.5 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    <GitCompareArrows className="size-3.5 text-primary" aria-hidden="true" />
                    Compare v{history[0].versionNumber} → v{current.versionNumber}
                  </Link>
                )}

                <button
                  role="menuitem"
                  type="button"
                  onClick={() => {
                    onCloseMenu();
                    onAddVersion(section.id);
                  }}
                  className="flex min-h-9 w-full items-center gap-2.5 px-3.5 text-left text-xs font-medium text-foreground hover:bg-muted"
                >
                  <Upload className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  Upload new version
                </button>

                {!isEmpty && (
                  <Link
                    role="menuitem"
                    to={sectionUrl}
                    onClick={onCloseMenu}
                    className="flex min-h-9 w-full items-center gap-2.5 px-3.5 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    <FilePenLine className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    Write workspace draft
                  </Link>
                )}

                {!isEmpty && current?.type === 'draft' && (
                  <button
                    role="menuitem"
                    type="button"
                    onClick={() => {
                      onCloseMenu();
                      handleExportChapter();
                    }}
                    className="flex min-h-9 w-full items-center gap-2.5 px-3.5 text-left text-xs font-medium text-foreground hover:bg-muted"
                  >
                    <Download className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    Export Markdown (.md)
                  </button>
                )}

                {originalUrl && (
                  <a
                    role="menuitem"
                    href={originalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={onCloseMenu}
                    className="flex min-h-9 w-full items-center gap-2.5 px-3.5 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    <ExternalLink className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    Open original link
                  </a>
                )}

                {isCanonical && (
                  <>
                    <div className="my-1 border-t border-border" />
                    {!isEmpty && (
                      <button
                        role="menuitem"
                        type="button"
                        onClick={() => {
                          onCloseMenu();
                          onToggleInclude(section.id);
                        }}
                        className="flex min-h-9 w-full items-center gap-2.5 px-3.5 text-left text-xs font-medium text-foreground hover:bg-muted"
                      >
                        <BookOpen className="size-3.5 text-muted-foreground" aria-hidden="true" />
                        {included ? 'Exclude from manuscript' : 'Include in manuscript'}
                      </button>
                    )}

                    {canonicalCount > 1 && (
                      <>
                        <button
                          role="menuitem"
                          type="button"
                          disabled={canonicalIndex <= 0}
                          onClick={() => {
                            onCloseMenu();
                            onMoveCanonical(section.id, -1);
                          }}
                          className="flex min-h-9 w-full items-center gap-2.5 px-3.5 text-left text-xs font-medium text-foreground hover:bg-muted disabled:opacity-40"
                        >
                          <ArrowUp className="size-3.5 text-muted-foreground" aria-hidden="true" />
                          Move up
                        </button>
                        <button
                          role="menuitem"
                          type="button"
                          disabled={canonicalIndex >= canonicalCount - 1}
                          onClick={() => {
                            onCloseMenu();
                            onMoveCanonical(section.id, 1);
                          }}
                          className="flex min-h-9 w-full items-center gap-2.5 px-3.5 text-left text-xs font-medium text-foreground hover:bg-muted disabled:opacity-40"
                        >
                          <ArrowDown className="size-3.5 text-muted-foreground" aria-hidden="true" />
                          Move down
                        </button>
                      </>
                    )}
                  </>
                )}

                <div className="my-1 border-t border-border" />
                <button
                  role="menuitem"
                  type="button"
                  onClick={() => {
                    onCloseMenu();
                    setDraftTitle(section.title);
                    setRenaming(true);
                  }}
                  className="flex min-h-9 w-full items-center gap-2.5 px-3.5 text-left text-xs font-medium text-foreground hover:bg-muted"
                >
                  <Pencil className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  Rename section
                </button>
                <button
                  role="menuitem"
                  type="button"
                  onClick={() => {
                    onCloseMenu();
                    void onTrashSection(section.id);
                  }}
                  className="flex min-h-9 w-full items-center gap-2.5 px-3.5 text-left text-xs font-medium text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  Move to Trash
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Expandable GitHub-style Version Timeline */}
      <AnimatePresence>
        {expanded && history.length > 0 && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div className="mx-4 mb-3 overflow-hidden rounded-lg border border-border bg-muted/35">
              <div className="flex items-center justify-between border-b border-border px-3.5 py-2 text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">Version history</span>
                <span className="tabular-nums">{section.versions.length} versions</span>
              </div>
              {section.versions.map((v, i) => {
                const isLatest = i === 0;
                return (
                  <div
                    key={v.versionNumber}
                    className={`flex flex-wrap items-center gap-3 px-3.5 py-2.5 ${i < section.versions.length - 1 ? 'border-b border-border' : ''}`}
                  >
                    <div className="flex size-8 flex-none items-center justify-center rounded-md border border-border bg-card">
                      <span className="font-mono text-xs font-semibold tabular-nums text-foreground">v{v.versionNumber}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <InlineMetaRow
                        items={[
                          isLatest ? 'Current' : versionFormatLabel(v),
                          paperVersionLabel(v),
                          v.uploadedBy?.split(' ')[0] || 'member',
                          v.uploadedAt,
                        ]}
                      />
                      {v.changeNote && (
                        <p className="mt-0.5 truncate text-xs text-foreground">{v.changeNote}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {!isLatest && (
                        <>
                          <Link
                            to={`${sectionUrl}?compare=${v.versionNumber}`}
                            className="inline-flex min-h-9 items-center gap-1 whitespace-nowrap rounded-md border border-input bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                          >
                            <GitCompareArrows className="size-3.5 text-primary" aria-hidden="true" />
                            Compare
                          </Link>
                          <button
                            type="button"
                            onClick={() => onRestore(section.id, v)}
                            className="inline-flex min-h-9 items-center gap-1 whitespace-nowrap rounded-md border border-input bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                          >
                            <RotateCcw className="size-3" aria-hidden="true" /> Restore
                          </button>
                        </>
                      )}
                      {section.versions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => void onTrashVersion(section.id, v)}
                          aria-label={`Move ${section.title} v${v.versionNumber} to Trash`}
                          title="Move version to Trash"
                          className="grid size-9 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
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
  const navigate = useNavigate();
  const [sections, setSections, status, reload] = usePaperSections(projectId);
  const [, setResources] = useResources(shared ? 0 : projectId);
  const [trashItems, setTrashItems] = useProjectTrash(projectId);
  const [viewMode, setViewMode] = useState<'chapters' | 'manuscript'>(initialView);
  const [modalOpen, setModalOpen] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [addingSection, setAddingSection] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [repoMenuOpen, setRepoMenuOpen] = useState(false);
  const [trashOpen, setTrashOpen] = useState(false);
  const [scraperSource, setScraperSource] = useState<ScraperSource | null>(null);
  const repoMenuRef = useRef<HTMLDivElement>(null);
  const scraperInputRef = useRef<HTMLInputElement>(null);
  const currentUser = useCurrentUser();

  useEffect(() => {
    setViewMode(initialView);
  }, [initialView]);

  useEffect(() => {
    if (!repoMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (repoMenuRef.current && !repoMenuRef.current.contains(event.target as Node)) {
        setRepoMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setRepoMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [repoMenuOpen]);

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

  const activeSection = visibleSections.find(s => s.id === activeSectionId) ?? visibleSections[0];
  const nextVersion = 1 + Math.max(0, ...(activeSection?.versions.map(v => v.versionNumber) ?? []));
  const filled = visibleSections.filter(s => s.versions.length > 0).length;

  const openModal = (sectionId?: string) => {
    const target = sectionId ?? visibleSections.find(s => s.versions.length > 0)?.id ?? visibleSections[0]?.id ?? null;
    setActiveSectionId(target);
    setModalOpen(true);
  };

  const handleAdd = async (version: PaperVersion, targetSectionId?: string) => {
    const chosenId = targetSectionId ?? activeSection?.id;
    if (!chosenId) return;
    const chosenSection = visibleSections.find(s => s.id === chosenId);
    let versionNumber = version.versionNumber;
    await setSections(prev =>
      prev.map(s =>
        s.id === chosenId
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
    toast.success(`v${versionNumber} committed to ${chosenSection?.title ?? 'chapter'}`);
    void logActivity(projectId, {
      type: 'upload',
      author: currentUser.name,
      initials: currentUser.initials,
      action: version.type === 'link' ? 'linked a version' : 'uploaded a version',
      detail: `${chosenSection?.title ?? 'chapter'} v${versionNumber}${version.changeNote ? ` — ${version.changeNote}` : ''}`,
    });
  };

  const handleRestoreVersionOrder = (sectionId: string, version: PaperVersion) => {
    void setSections(prev =>
      prev.map(s => {
        if (s.id !== sectionId) return s;
        const latest = s.versions.find(v => v.versionNumber === version.versionNumber);
        if (!latest) throw new Error('This version is no longer available.');
        const others = s.versions.filter(v => v.versionNumber !== version.versionNumber);
        return { ...s, versions: [latest, ...others] };
      }),
    )
      .then(() => toast.success(`Set v${version.versionNumber} as current version`))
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

  const handleRenameSection = async (sectionId: string, nextTitle: string) => {
    const previous = visibleSections.find(s => s.id === sectionId);
    try {
      await setSections(prev =>
        prev.map(s => (s.id === sectionId ? { ...s, title: nextTitle } : s)),
      );
      toast.success(`Renamed to "${nextTitle}"`);
      void logActivity(projectId, {
        type: 'status',
        author: currentUser.name,
        initials: currentUser.initials,
        action: 'renamed chapter',
        detail: previous ? `${previous.title} → ${nextTitle}` : nextTitle,
      });
    } catch {
      toast.error('Could not rename section.');
    }
  };

  const handleTrashSection = async (sectionId: string) => {
    const holder: { item: TrashItem | null } = { item: null };
    try {
      await setSections(prev => {
        const result = trashSection(prev, sectionId, currentUser.name);
        holder.item = result.item;
        return result.sections;
      });
      if (holder.item) {
        const item = holder.item;
        await setTrashItems(prev => [item, ...prev]);
        toast.success(`Moved "${item.title}" to Trash`, {
          action: { label: 'View Trash', onClick: () => setTrashOpen(true) },
        });
        void logActivity(projectId, {
          type: 'status',
          author: currentUser.name,
          initials: currentUser.initials,
          action: 'moved chapter to Trash',
          detail: item.title,
        });
      }
    } catch {
      toast.error('Could not move section to Trash.');
    }
  };

  const handleTrashVersion = async (sectionId: string, version: PaperVersion) => {
    const holder: { item: TrashItem | null } = { item: null };
    try {
      await setSections(prev => {
        const result = trashVersion(prev, sectionId, version.versionNumber, currentUser.name);
        holder.item = result.item;
        return result.sections;
      });
      if (holder.item) {
        const item = holder.item;
        await setTrashItems(prev => [item, ...prev]);
        toast.success(`Moved ${item.title} to Trash`, {
          action: { label: 'View Trash', onClick: () => setTrashOpen(true) },
        });
        void logActivity(projectId, {
          type: 'status',
          author: currentUser.name,
          initials: currentUser.initials,
          action: 'moved version to Trash',
          detail: item.title,
        });
      }
    } catch {
      toast.error('Could not move version to Trash.');
    }
  };

  const handleRestoreTrashItem = async (item: TrashItem) => {
    try {
      if (item.kind === 'section') {
        await setSections(prev => restoreTrashedSection(prev, item));
      } else if (item.kind === 'version') {
        await setSections(prev => restoreTrashedVersion(prev, item));
      } else if (item.kind === 'resource' && !shared) {
        await setResources(prev => restoreTrashedResource(prev, item));
      }
      await setTrashItems(prev => removeTrashItem(prev, item.id));
      toast.success(`Restored "${item.title}"`);
      void logActivity(projectId, {
        type: 'status',
        author: currentUser.name,
        initials: currentUser.initials,
        action: `restored ${item.kind} from Trash`,
        detail: item.title,
      });
    } catch {
      toast.error('Could not restore item from Trash.');
    }
  };

  const handleDeleteTrashPermanent = async (item: TrashItem) => {
    try {
      await setTrashItems(prev => removeTrashItem(prev, item.id));
      toast.success(`Permanently removed "${item.title}"`);
    } catch {
      toast.error('Could not remove item from Trash.');
    }
  };

  const handleEmptyTrash = async () => {
    try {
      await setTrashItems(() => []);
      toast.success('Trash emptied');
    } catch {
      toast.error('Could not empty Trash.');
    }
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

  const handleScraperFilePicked = (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    event.target.value = '';
    if (!picked) return;
    setScraperSource({
      kind: 'local',
      file: picked,
      title: projectTitle,
    });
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
      <div className="rounded-xl border border-border bg-card p-6 text-sm text-foreground">
        <p role="alert">Paper sections could not be loaded.</p>
        <button
          type="button"
          className="mt-2 min-h-11 font-semibold text-primary underline"
          onClick={() => void reload().catch(() => toast.error('Paper sections could not be loaded.'))}
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <input
        ref={scraperInputRef}
        type="file"
        accept=".pdf,.docx"
        className="sr-only"
        aria-label="Choose a PDF or DOCX manuscript for Paper Scraper"
        onChange={handleScraperFilePicked}
      />

      {/* Calm repository toolbar: View tabs on left, one primary CTA + quiet actions on right */}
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
              Releases &amp; Manuscript
              {staleState.stale && (
                <span className="ml-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                  · Out of date
                </span>
              )}
            </button>
          </div>

          <p className="text-xs tabular-nums text-muted-foreground">
            {filled} of {visibleSections.length} chapters active
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {trashItems.length > 0 && (
            <button
              type="button"
              onClick={() => setTrashOpen(true)}
              className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-card px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              <span>Trash</span>
              <span className="tabular-nums font-semibold text-foreground">{trashItems.length}</span>
            </button>
          )}

          {viewMode === 'chapters' && (
            <>
              <button
                type="button"
                onClick={() => setAddingSection(prev => !prev)}
                className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-input bg-card px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
              >
                <Plus className="size-3.5" aria-hidden="true" /> Add section
              </button>

              <button
                type="button"
                onClick={() => openModal()}
                disabled={visibleSections.length === 0}
                className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-45"
              >
                <Upload className="size-3.5" aria-hidden="true" /> Upload version
              </button>
            </>
          )}

          {/* Secondary repository actions menu (Paper Scraper, Trash, Publish to Commons) */}
          <div ref={repoMenuRef} className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={repoMenuOpen}
              aria-label="More paper actions"
              title="More paper actions"
              onClick={() => setRepoMenuOpen(prev => !prev)}
              className="grid size-10 place-items-center rounded-lg border border-input bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <MoreHorizontal className="size-4" aria-hidden="true" />
            </button>

            {repoMenuOpen && (
              <div
                role="menu"
                aria-label="Paper repository actions"
                className="absolute right-0 z-30 mt-1.5 w-60 overflow-hidden rounded-xl border border-border bg-card py-1.5 shadow-lg"
              >
                {!shared && (
                  <button
                    role="menuitem"
                    type="button"
                    onClick={() => {
                      setRepoMenuOpen(false);
                      scraperInputRef.current?.click();
                    }}
                    className="flex min-h-10 w-full items-center gap-2.5 px-3.5 text-left text-xs font-medium text-foreground hover:bg-muted"
                  >
                    <Scissors className="size-3.5 text-primary" aria-hidden="true" />
                    Extract chapters (Paper Scraper)
                  </button>
                )}

                <button
                  role="menuitem"
                  type="button"
                  onClick={() => {
                    setRepoMenuOpen(false);
                    setTrashOpen(true);
                  }}
                  className="flex min-h-10 w-full items-center justify-between gap-2.5 px-3.5 text-left text-xs font-medium text-foreground hover:bg-muted"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Trash2 className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    Project Trash
                  </span>
                  <span className="tabular-nums text-muted-foreground">{trashItems.length}</span>
                </button>

                {!shared && (
                  <>
                    <div className="my-1 border-t border-border" />
                    <Link
                      role="menuitem"
                      to="/commons/publish"
                      onClick={() => setRepoMenuOpen(false)}
                      className="flex min-h-10 w-full items-center gap-2.5 px-3.5 text-xs font-medium text-foreground hover:bg-muted"
                    >
                      <Globe className="size-3.5 text-muted-foreground" aria-hidden="true" />
                      Publish public link to Commons
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>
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
                placeholder="e.g., Chapter 6 — Recommendations or Appendix A"
                className="h-10 min-w-[14rem] flex-1 rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                autoFocus
              />
              <button
                type="submit"
                disabled={!newSectionTitle.trim()}
                className="min-h-10 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-45"
              >
                Create section
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingSection(false);
                  setNewSectionTitle('');
                }}
                className="min-h-10 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                Cancel
              </button>
            </form>
          )}

          {/* GitHub-style 3-column chapter repository table */}
          <div className="rounded-xl border border-border bg-card">
            <div className="hidden grid-cols-[minmax(0,2.1fr)_minmax(0,2.1fr)_minmax(0,1.2fr)_5.5rem] items-center gap-x-4 border-b border-border bg-muted/40 px-4 py-2.5 text-xs font-semibold text-muted-foreground md:grid">
              <span>Chapter</span>
              <span>Latest change</span>
              <span>Version</span>
              <span className="text-right">Actions</span>
            </div>

            {visibleSections.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-semibold text-foreground">No chapters in this repository yet</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Add a chapter section, upload a file, or extract chapters from an existing PDF/DOCX manuscript.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAddingSection(true)}
                    className="min-h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
                  >
                    Add first chapter
                  </button>
                  {!shared && (
                    <button
                      type="button"
                      onClick={() => scraperInputRef.current?.click()}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-input bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
                    >
                      <Scissors className="size-3.5 text-primary" aria-hidden="true" />
                      Extract with Paper Scraper
                    </button>
                  )}
                </div>
              </div>
            ) : (
              visibleSections.map(section => {
                const canonicalIndex = canonicalChapters.findIndex(c => c.id === section.id);
                return (
                  <SectionRow
                    key={section.id}
                    section={section}
                    projectId={projectId}
                    canonicalIndex={canonicalIndex}
                    canonicalCount={canonicalChapters.length}
                    menuOpen={openMenuId === section.id}
                    onToggleMenu={() => setOpenMenuId(prev => (prev === section.id ? null : section.id))}
                    onCloseMenu={() => setOpenMenuId(null)}
                    onAddVersion={openModal}
                    onRestore={handleRestoreVersionOrder}
                    onMoveCanonical={handleMoveCanonical}
                    onToggleInclude={handleToggleInclude}
                    onRenameSection={handleRenameSection}
                    onTrashSection={handleTrashSection}
                    onTrashVersion={handleTrashVersion}
                  />
                );
              })
            )}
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
          sections={visibleSections}
          selectedSectionId={activeSection.id}
          onSelectSection={setActiveSectionId}
          onStartDraft={sectionId => navigate(`/project/${projectId}/paper/${encodeURIComponent(sectionId)}`)}
          onClose={() => setModalOpen(false)}
          onAdd={handleAdd}
          allowUpload={!shared}
        />
      )}

      <TrashModal
        open={trashOpen}
        onClose={() => setTrashOpen(false)}
        items={trashItems}
        onRestore={handleRestoreTrashItem}
        onDeletePermanent={handleDeleteTrashPermanent}
        onEmptyTrash={handleEmptyTrash}
      />

      <PaperScraperModal
        source={scraperSource}
        defaultProjectId={projectId}
        onClose={() => setScraperSource(null)}
        onImported={() => {
          setScraperSource(null);
          void reload();
        }}
      />
    </div>
  );
}
