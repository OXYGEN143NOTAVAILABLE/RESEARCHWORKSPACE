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
  Link2,
  Plus,
  RotateCcw,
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
import { useCurrentUser } from '../context/CurrentUser';
import { recordActivity as logActivity, safeWebUrl } from '../utils/api';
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
}: SectionRowProps) {
  const [expanded, setExpanded] = useState(false);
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

  return (
    <div className="border-b border-border last:border-0">
      <div className="flex flex-wrap items-center gap-3 px-4 py-3">
        <div className="flex-none">
          {isEmpty ? (
            <div className="flex size-8 items-center justify-center rounded-lg border-2 border-dashed border-border">
              <Plus className="size-3.5 text-muted-foreground" aria-hidden="true" />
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
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            {isEmpty ? (
              <span className="text-sm font-medium text-muted-foreground">{section.title}</span>
            ) : (
              <Link
                to={`/project/${projectId}/paper/${encodeURIComponent(section.id)}`}
                className="inline-flex min-h-10 items-center rounded-md text-sm font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline"
              >
                {section.title}
              </Link>
            )}
            {!isEmpty && (
              <span className="text-xs tabular-nums text-muted-foreground">
                {versionFormatLabel(current)} · {paperVersionLabel(current)} · {current.uploadedAt}
                {pageSpan ? ` · ${pageSpan}` : ''}
                {isCanonical && !included ? ' · Excluded from manuscript' : ''}
              </span>
            )}
          </div>
          {!isEmpty && current.changeNote && (
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{current.changeNote}</p>
          )}
          {isEmpty && <p className="text-xs text-muted-foreground">No version yet</p>}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {isCanonical && canonicalCount > 1 && (
            <div className="mr-1 flex items-center">
              <button
                type="button"
                disabled={canonicalIndex <= 0}
                onClick={() => onMoveCanonical(section.id, -1)}
                aria-label={`Move ${section.title} up`}
                title="Move up"
                className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
              >
                <ArrowUp className="size-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={canonicalIndex >= canonicalCount - 1}
                onClick={() => onMoveCanonical(section.id, 1)}
                aria-label={`Move ${section.title} down`}
                title="Move down"
                className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
              >
                <ArrowDown className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {isCanonical && !isEmpty && (
            <button
              type="button"
              onClick={() => onToggleInclude(section.id)}
              aria-pressed={included}
              title={included ? 'Included in Unified Manuscript (click to exclude)' : 'Excluded from Unified Manuscript (click to include)'}
              className={`inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium transition-colors hover:bg-muted ${
                included ? 'text-foreground' : 'text-muted-foreground'
              }`}
            >
              <BookOpen className="size-3.5" aria-hidden="true" />
              <span className="hidden md:inline">{included ? 'In manuscript' : 'Excluded'}</span>
            </button>
          )}

          {!isEmpty && current.type === 'draft' && (
            <button
              type="button"
              onClick={handleExportChapter}
              className="grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label={`Export ${section.title} as Markdown`}
              title="Export chapter (.md)"
            >
              <Download className="size-4" aria-hidden="true" />
            </button>
          )}

          {originalUrl && (
            <a
              href={originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={e => e.stopPropagation()}
              className="grid size-10 place-items-center rounded-lg text-accent-foreground hover:bg-accent"
              aria-label={`Open original for ${section.title} in a new tab`}
              title="Open original"
            >
              <ExternalLink className="size-4" aria-hidden="true" />
            </a>
          )}

          {!isEmpty && (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onAddVersion(section.id);
              }}
              className="grid size-10 place-items-center rounded-lg text-accent-foreground hover:bg-accent"
              aria-label={`Add version for ${section.title}`}
              title="Add new version"
            >
              <Upload className="size-4" aria-hidden="true" />
            </button>
          )}

          {isEmpty && (
            <>
              <Link
                to={`/project/${projectId}/paper/${encodeURIComponent(section.id)}`}
                className="inline-flex min-h-10 items-center whitespace-nowrap rounded-lg px-2.5 text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
              >
                Write draft
              </Link>
              <button
                type="button"
                onClick={() => onAddVersion(section.id)}
                className="inline-flex min-h-10 items-center gap-1 whitespace-nowrap rounded-lg border border-input px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
              >
                <Plus className="size-3.5" aria-hidden="true" /> Add
              </button>
            </>
          )}

          {history.length > 0 && (
            <button
              type="button"
              aria-expanded={expanded}
              onClick={e => {
                e.stopPropagation();
                setExpanded(p => !p);
              }}
              className="inline-flex min-h-10 items-center gap-1 whitespace-nowrap rounded-lg px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label={`Version history for ${section.title}`}
            >
              <ChevronDown className={`size-3.5 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
              <span className="hidden tabular-nums sm:inline">{history.length} older</span>
            </button>
          )}
        </div>
      </div>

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
                    <span className="text-[10px] font-semibold tabular-nums text-muted-foreground">v{v.versionNumber}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground">{versionFormatLabel(v)}</span>
                      <span>· {paperVersionLabel(v)} · {v.uploadedAt}</span>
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
                <span className="ml-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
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
          {!shared && (
            <Link
              to="/commons/publish"
              className="inline-flex min-h-11 items-center whitespace-nowrap rounded-lg border border-input bg-card px-3 text-sm font-semibold text-foreground hover:bg-muted"
            >
              Publish a public link
            </Link>
          )}
          {viewMode === 'chapters' && (
            <>
              <button
                type="button"
                onClick={() => setAddingSection(prev => !prev)}
                className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg border border-input bg-card px-3 text-sm font-semibold text-foreground hover:bg-muted"
              >
                <Plus className="size-3.5" aria-hidden="true" /> Add section
              </button>
              <button
                type="button"
                onClick={() => {
                  const first = visibleSections.find(s => s.versions.length === 0) ?? visibleSections[0];
                  if (first) openModal(first.id);
                }}
                className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <Upload className="size-3.5" aria-hidden="true" /> Add version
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
        />
      )}
    </div>
  );
}
