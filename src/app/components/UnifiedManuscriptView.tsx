import React, { useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  Download,
  ExternalLink,
  FileDown,
  FileText,
  History,
  Loader2,
  PanelLeft,
  Pencil,
  Save,
  Sparkles,
  Tag,
} from 'lucide-react';
import { toast } from 'sonner';
import { paperVersionLabel, type PaperSection, type PaperVersion } from '../data/paper';
import {
  assembleUnifiedManuscript,
  getCanonicalChapters,
  getManuscriptCompositions,
  isCompositionStale,
  renameManuscriptRelease,
  saveManuscriptComposition,
  triggerTextDownload,
} from '../utils/manuscriptComposition';
import { getFile, safeWebUrl } from '../utils/api';
import { extractDocumentFromBlob } from '../utils/documentExtractor';
import { DocumentCanvasShell, DocumentPaperSheet, docToolbarButton } from './DocumentCanvasShell';
import { ModalShell } from './ui/WorkspacePrimitives';
import { useGoogleWorkspace } from '../context/GoogleWorkspaceContext';
import { createGoogleDocWithText } from '../lib/googleWorkspaceApi';
import { GoogleConfirmModal } from './GoogleConfirmModal';

const RELEASE_PRESETS = [
  'Proposal Defense',
  'Pre-Oral Draft',
  'Committee Review',
  'Final Submission',
] as const;

interface UnifiedManuscriptViewProps {
  projectId: number;
  projectTitle: string;
  sections: PaperSection[];
  authorName: string;
  onSaveSections: (updater: (prev: PaperSection[]) => PaperSection[]) => Promise<void>;
  onMoveCanonicalChapter: (sectionId: string, direction: -1 | 1) => void;
  onToggleInclude: (sectionId: string) => void;
}

function slugifyFilename(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'unified-manuscript'
  );
}

export function UnifiedManuscriptView({
  projectId,
  projectTitle,
  sections,
  authorName,
  onSaveSections,
  onMoveCanonicalChapter,
  onToggleInclude,
}: UnifiedManuscriptViewProps) {
  const [zoom, setZoom] = useState('fit');
  const [controlsOpen, setControlsOpen] = useState(true);
  const [selectedVersions, setSelectedVersions] = useState<Record<string, number>>({});
  const [viewingCompositionVersion, setViewingCompositionVersion] = useState<number | 'live'>('live');
  const [extractedFallbacks, setExtractedFallbacks] = useState<Record<string, string>>({});
  const [extractingKeys, setExtractingKeys] = useState<Record<string, boolean>>({});
  const [savingComposition, setSavingComposition] = useState(false);
  const [releaseDialog, setReleaseDialog] = useState<
    | null
    | { mode: 'create' }
    | { mode: 'rename'; compositionVersion: number }
  >(null);
  const [releaseNameInput, setReleaseNameInput] = useState('');
  const [releaseNoteInput, setReleaseNoteInput] = useState('');
  const { accessToken, isConnected, connect, handleApiError } = useGoogleWorkspace();
  const [exportDocConfirmOpen, setExportDocConfirmOpen] = useState(false);
  const [exportingDoc, setExportingDoc] = useState(false);

  const canonicalChapters = useMemo(() => getCanonicalChapters(sections), [sections]);
  const compositions = useMemo(() => getManuscriptCompositions(sections), [sections]);
  const latestComposition = compositions[0];
  const staleState = useMemo(
    () => isCompositionStale(latestComposition?.compositionMeta, sections),
    [latestComposition, sections],
  );

  const assembled = useMemo(
    () =>
      assembleUnifiedManuscript(sections, {
        documentTitle: projectTitle,
        selectedVersions,
        extractedFallbacks,
      }),
    [sections, projectTitle, selectedVersions, extractedFallbacks],
  );

  const activeHistoricalSnapshot: PaperVersion | undefined =
    viewingCompositionVersion === 'live'
      ? undefined
      : compositions.find(
          v => (v.compositionMeta?.compositionVersion ?? v.versionNumber) === viewingCompositionVersion,
        );

  const isViewingHistory = !!activeHistoricalSnapshot;

  function openCreateReleaseDialog() {
    if (assembled.members.length === 0) {
      toast.error('Include at least one chapter with content before saving a release.');
      return;
    }
    setReleaseNameInput('');
    setReleaseNoteInput('');
    setReleaseDialog({ mode: 'create' });
  }

  function openRenameReleaseDialog(snapshot: PaperVersion) {
    const compVer = snapshot.compositionMeta?.compositionVersion ?? snapshot.versionNumber;
    setReleaseNameInput(snapshot.compositionMeta?.releaseName ?? '');
    setReleaseNoteInput(snapshot.compositionMeta?.note ?? '');
    setReleaseDialog({ mode: 'rename', compositionVersion: compVer });
  }

  async function handleSaveRelease(event?: React.FormEvent) {
    event?.preventDefault();
    if (!releaseDialog || savingComposition) return;
    setSavingComposition(true);
    try {
      if (releaseDialog.mode === 'create') {
        let createdVersion = 1;
        const chosenName = releaseNameInput.trim();
        await onSaveSections(prev => {
          const result = saveManuscriptComposition(prev, assembled, authorName, {
            releaseName: chosenName || undefined,
            note: releaseNoteInput.trim() || undefined,
          });
          createdVersion = result.compositionVersion;
          return result.sections;
        });
        setViewingCompositionVersion(createdVersion);
        setReleaseDialog(null);
        toast.success(
          chosenName
            ? `Saved release "${chosenName}" (v${createdVersion})`
            : `Saved Manuscript Release v${createdVersion}`,
        );
      } else {
        const targetVer = releaseDialog.compositionVersion;
        const chosenName = releaseNameInput.trim();
        await onSaveSections(prev =>
          renameManuscriptRelease(prev, targetVer, chosenName, releaseNoteInput),
        );
        setReleaseDialog(null);
        toast.success(chosenName ? `Renamed release to "${chosenName}"` : `Updated release v${targetVer}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save manuscript release.');
    } finally {
      setSavingComposition(false);
    }
  }

  async function handleExtractBinaryChapter(section: PaperSection, version: PaperVersion) {
    if (!version.fileId) {
      toast.error('No stored file is attached to this chapter version.');
      return;
    }
    const key = `${section.id}:${version.versionNumber}`;
    setExtractingKeys(prev => ({ ...prev, [key]: true }));
    try {
      const blob = await getFile(version.fileId, undefined, projectId);
      const ext = (version.fileType ?? 'pdf').toLowerCase();
      const extracted = await extractDocumentFromBlob(blob, `${section.title}.${ext}`, version.fileType);
      const fullText = extracted.pages
        .map(page => page.text.trim())
        .filter(Boolean)
        .join('\n\n');
      if (!fullText) {
        toast.error('No selectable text could be extracted from this file.');
        return;
      }
      setExtractedFallbacks(prev => ({ ...prev, [key]: fullText }));
      toast.success(`Extracted text from ${section.title} into the live preview`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not extract text from this chapter file.');
    } finally {
      setExtractingKeys(prev => ({ ...prev, [key]: false }));
    }
  }

  function handleExportMarkdown() {
    const filenameBase = slugifyFilename(projectTitle);
    if (activeHistoricalSnapshot) {
      const compVer = activeHistoricalSnapshot.compositionMeta?.compositionVersion ?? activeHistoricalSnapshot.versionNumber;
      triggerTextDownload(
        `${filenameBase}-composition-v${compVer}.md`,
        activeHistoricalSnapshot.draftText ?? '',
        'text/markdown;charset=utf-8',
      );
      toast.success(`Exported Composition v${compVer} as Markdown`);
      return;
    }
    triggerTextDownload(`${filenameBase}.md`, assembled.markdown, 'text/markdown;charset=utf-8');
    toast.success('Exported unified manuscript as Markdown');
  }

  function handleExportWord() {
    const filenameBase = slugifyFilename(projectTitle);
    if (activeHistoricalSnapshot) {
      const compVer = activeHistoricalSnapshot.compositionMeta?.compositionVersion ?? activeHistoricalSnapshot.versionNumber;
      const escapedBody = (activeHistoricalSnapshot.draftText ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n{2,}/g, '</p><p>')
        .replace(/\n/g, '<br/>');
      const docHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><title>${projectTitle} (Composition v${compVer})</title></head><body style="font-family:Georgia,serif;max-width:740px;margin:40px auto;line-height:1.7;"><p>${escapedBody}</p></body></html>`;
      triggerTextDownload(`${filenameBase}-composition-v${compVer}.doc`, docHtml, 'application/msword;charset=utf-8');
      toast.success(`Exported Composition v${compVer} for Word`);
      return;
    }
    triggerTextDownload(`${filenameBase}.doc`, assembled.html, 'application/msword;charset=utf-8');
    toast.success('Exported unified manuscript for Word');
  }

  const staleBanner =
    !isViewingHistory && staleState.stale ? (
      <div
        role="status"
        className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-amber-300/70 bg-amber-50/70 px-3 py-2.5 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-100"
      >
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <div className="min-w-0 space-y-0.5">
            <p className="font-semibold">
              Latest release ({latestComposition ? paperVersionLabel(latestComposition) : 'saved snapshot'}) is out of date
            </p>
            <ul className="list-disc space-y-0.5 pl-4 text-amber-900/90 dark:text-amber-200/90">
              {staleState.reasons.slice(0, 4).map(reason => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreateReleaseDialog}
          disabled={savingComposition}
          className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          <Tag className="size-3.5" aria-hidden="true" />
          Save updated release
        </button>
      </div>
    ) : isViewingHistory && activeHistoricalSnapshot ? (
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"
      >
        <p>
          Viewing frozen release{' '}
          <strong className="font-semibold text-foreground">
            {paperVersionLabel(activeHistoricalSnapshot)}
          </strong>
          {activeHistoricalSnapshot.uploadedAt ? ` · ${activeHistoricalSnapshot.uploadedAt}` : ''}
          {activeHistoricalSnapshot.uploadedBy ? ` · ${activeHistoricalSnapshot.uploadedBy}` : ''}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openRenameReleaseDialog(activeHistoricalSnapshot)}
            className="inline-flex min-h-9 items-center gap-1 rounded-md border border-input bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
          >
            <Pencil className="size-3" aria-hidden="true" />
            Rename release
          </button>
          <button
            type="button"
            onClick={() => setViewingCompositionVersion('live')}
            className="min-h-9 rounded-md border border-input bg-background px-2.5 text-xs font-semibold text-foreground hover:bg-muted"
          >
            Return to live assembly
          </button>
        </div>
      </div>
    ) : undefined;

  const statusSummary = isViewingHistory && activeHistoricalSnapshot
    ? paperVersionLabel(activeHistoricalSnapshot)
    : `${assembled.members.length} ${assembled.members.length === 1 ? 'section' : 'sections'} · ${assembled.wordCount.toLocaleString()} words · ~${assembled.estimatedPages} ${assembled.estimatedPages === 1 ? 'page' : 'pages'}`;

  return (
    <div className="flex min-h-[72dvh] flex-col overflow-hidden rounded-xl border border-border bg-card lg:flex-row">
      {/* Left composition controls panel */}
      {controlsOpen && (
        <aside
          aria-label="Manuscript composition controls"
          className="flex w-full shrink-0 flex-col border-b border-border bg-card lg:w-80 lg:border-b-0 lg:border-r"
        >
          <div className="border-b border-border px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-foreground">Composition</h2>
              <span className="text-xs tabular-nums text-muted-foreground">
                {assembled.members.length} / {canonicalChapters.length} included
              </span>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Independent chapters remain canonical. Select versions and order to assemble.
            </p>
          </div>

          {/* Historical releases switcher */}
          <div className="border-b border-border px-4 py-3">
            <label className="block text-xs font-semibold text-foreground" htmlFor="manuscript-composition-select">
              <span className="inline-flex items-center gap-1.5">
                <History className="size-3.5 text-muted-foreground" aria-hidden="true" />
                Manuscript releases
              </span>
            </label>
            <select
              id="manuscript-composition-select"
              value={viewingCompositionVersion === 'live' ? 'live' : String(viewingCompositionVersion)}
              onChange={event => {
                const value = event.target.value;
                setViewingCompositionVersion(value === 'live' ? 'live' : Number(value));
              }}
              className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-2.5 text-xs font-medium text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <option value="live">
                Live assembly ({staleState.stale ? 'Unsaved changes' : latestComposition ? 'Matches latest release' : 'Draft'})
              </option>
              {compositions.map(comp => {
                const compVer = comp.compositionMeta?.compositionVersion ?? comp.versionNumber;
                return (
                  <option key={compVer} value={String(compVer)}>
                    {paperVersionLabel(comp)} · {comp.uploadedAt} ({comp.compositionMeta?.includedSections.length ?? 0} sections)
                  </option>
                );
              })}
            </select>
          </div>

          {/* Chapter order, inclusion, and per-chapter version picker */}
          <div className="flex-1 overflow-y-auto divide-y divide-border">
            {canonicalChapters.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-muted-foreground">
                No chapters yet. Add content in the Chapters view or run Paper Scraper from your library.
              </div>
            ) : (
              canonicalChapters.map((section, index) => {
                const hasContent = section.versions.length > 0;
                const included = section.includeInManuscript !== false;
                const activeVersionNum = selectedVersions[section.id] ?? section.versions[0]?.versionNumber;
                const mapping = section.sourceMapping;
                const pageSpan =
                  mapping?.startPage && mapping?.endPage
                    ? mapping.startPage === mapping.endPage
                      ? `p. ${mapping.startPage}`
                      : `pp. ${mapping.startPage}–${mapping.endPage}`
                    : null;

                return (
                  <div
                    key={section.id}
                    className={`px-3.5 py-2.5 transition-colors ${!included ? 'opacity-60' : ''}`}
                  >
                    <div className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        checked={included}
                        disabled={isViewingHistory}
                        onChange={() => onToggleInclude(section.id)}
                        aria-label={`Include ${section.title} in unified manuscript`}
                        className="mt-1 size-4 shrink-0 rounded border-input accent-primary"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <Link
                            to={`/project/${projectId}/paper/${encodeURIComponent(section.id)}`}
                            className="truncate text-xs font-semibold text-foreground hover:text-primary hover:underline"
                          >
                            {section.title}
                          </Link>
                          <div className="flex shrink-0 items-center">
                            <button
                              type="button"
                              disabled={isViewingHistory || index === 0}
                              onClick={() => onMoveCanonicalChapter(section.id, -1)}
                              aria-label={`Move ${section.title} up`}
                              className="grid size-7 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
                            >
                              <ArrowUp className="size-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={isViewingHistory || index === canonicalChapters.length - 1}
                              onClick={() => onMoveCanonicalChapter(section.id, 1)}
                              aria-label={`Move ${section.title} down`}
                              className="grid size-7 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
                            >
                              <ArrowDown className="size-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          {hasContent ? (
                            <select
                              aria-label={`Version for ${section.title}`}
                              disabled={isViewingHistory || !included}
                              value={activeVersionNum}
                              onChange={event =>
                                setSelectedVersions(prev => ({
                                  ...prev,
                                  [section.id]: Number(event.target.value),
                                }))
                              }
                              className="h-8 max-w-[10rem] rounded border border-input bg-background px-2 text-xs font-medium text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
                            >
                              {section.versions.map((version, vIndex) => (
                                <option key={version.versionNumber} value={version.versionNumber}>
                                  v{version.versionNumber} ({version.type === 'draft' ? 'Draft' : version.type === 'link' ? 'Link' : version.fileType || 'File'})
                                  {vIndex === 0 ? ' · latest' : ''}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span>Empty section</span>
                          )}
                          {pageSpan && <span className="tabular-nums">{pageSpan}</span>}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      )}

      {/* Right Google Docs-style Unified Manuscript viewer */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <DocumentCanvasShell
          kind="DRAFT"
          subtitle={isViewingHistory ? 'Saved composition snapshot' : 'Unified manuscript'}
          zoom={zoom}
          onZoomChange={setZoom}
          showRuler={true}
          onPrint={() => window.print()}
          ariaLabel="Unified manuscript preview"
          status={statusSummary}
          banner={staleBanner}
          leading={
            <button
              type="button"
              className={docToolbarButton}
              aria-expanded={controlsOpen}
              onClick={() => setControlsOpen(open => !open)}
            >
              <PanelLeft className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">{controlsOpen ? 'Hide chapters' : 'Chapters'}</span>
            </button>
          }
          actions={
            <>
              {!isViewingHistory && (
                <button
                  type="button"
                  disabled={savingComposition || assembled.members.length === 0}
                  onClick={openCreateReleaseDialog}
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {savingComposition ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Tag className="size-4" aria-hidden="true" />
                  )}
                  <span>Save release</span>
                </button>
              )}
              <button
                type="button"
                className={docToolbarButton}
                disabled={isViewingHistory ? !activeHistoricalSnapshot?.draftText : assembled.members.length === 0}
                onClick={handleExportMarkdown}
                title="Export Markdown (.md)"
              >
                <Download className="size-4" aria-hidden="true" />
                <span className="hidden xl:inline">.md</span>
              </button>
              <button
                type="button"
                className={docToolbarButton}
                disabled={isViewingHistory ? !activeHistoricalSnapshot?.draftText : assembled.members.length === 0}
                onClick={handleExportWord}
                title="Export Word (.doc)"
              >
                <FileDown className="size-4" aria-hidden="true" />
                <span className="hidden xl:inline">.doc</span>
              </button>
              <button
                type="button"
                className={docToolbarButton}
                disabled={exportingDoc || (isViewingHistory ? !activeHistoricalSnapshot?.draftText : assembled.members.length === 0)}
                onClick={() => setExportDocConfirmOpen(true)}
                title="Export to Google Docs"
              >
                <ExternalLink className="size-4" aria-hidden="true" />
                <span className="hidden xl:inline">Google Doc</span>
              </button>
            </>
          }
        >
          <div className="px-3 py-6 sm:px-6 sm:py-8">
            <DocumentPaperSheet zoom={zoom} className="min-h-[65dvh] px-6 py-10 sm:px-14 sm:py-12">
              {isViewingHistory && activeHistoricalSnapshot ? (
                <article className="space-y-4">
                  <header className="border-b border-border pb-4">
                    <p className="text-xs font-medium text-muted-foreground tabular-nums">
                      {paperVersionLabel(activeHistoricalSnapshot)}
                      {activeHistoricalSnapshot.uploadedAt ? ` · Saved ${activeHistoricalSnapshot.uploadedAt}` : ''}
                    </p>
                    <h1 className="mt-1 font-serif text-3xl font-semibold leading-tight text-foreground">
                      {activeHistoricalSnapshot.title || projectTitle}
                    </h1>
                    {activeHistoricalSnapshot.compositionMeta?.note && (
                      <p className="mt-2 text-sm text-muted-foreground">
                        {activeHistoricalSnapshot.compositionMeta.note}
                      </p>
                    )}
                    {activeHistoricalSnapshot.compositionMeta && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Frozen chapters:{' '}
                        {activeHistoricalSnapshot.compositionMeta.includedSections
                          .map(member => `${member.title} (v${member.versionNumber})`)
                          .join(' · ')}
                      </p>
                    )}
                  </header>
                  <div className="space-y-4 font-serif text-[15px] leading-[1.85] text-foreground">
                    {(activeHistoricalSnapshot.draftText || '')
                      .split(/\n{2,}/)
                      .map(block => block.trim())
                      .filter(Boolean)
                      .map((block, index) => {
                        if (index === 0 && block.startsWith('# ')) {
                          const heading = block.slice(2).trim();
                          const headerTitle = (activeHistoricalSnapshot.title || projectTitle).trim();
                          if (heading.toLowerCase() === headerTitle.toLowerCase()) return null;
                        }
                        if (block.startsWith('## ')) {
                          return (
                            <h2
                              key={index}
                              className="border-b border-border/60 pb-2 pt-4 font-serif text-xl font-semibold text-foreground"
                            >
                              {block.slice(3).trim()}
                            </h2>
                          );
                        }
                        if (block.startsWith('### ')) {
                          return (
                            <h3
                              key={index}
                              className="pt-2 font-serif text-base font-semibold text-foreground"
                            >
                              {block.slice(4).trim()}
                            </h3>
                          );
                        }
                        if (block.startsWith('# ')) {
                          return (
                            <h2
                              key={index}
                              className="pt-4 font-serif text-2xl font-semibold text-foreground"
                            >
                              {block.slice(2).trim()}
                            </h2>
                          );
                        }
                        if (block.startsWith('_') && block.endsWith('_') && block.length > 2) {
                          return (
                            <p
                              key={index}
                              className="rounded-lg border border-border bg-muted/40 px-4 py-2.5 font-sans text-xs italic text-muted-foreground"
                            >
                              {block.slice(1, -1)}
                            </p>
                          );
                        }
                        return (
                          <p key={index} className="whitespace-pre-wrap">
                            {block}
                          </p>
                        );
                      })}
                  </div>
                </article>
              ) : assembled.items.length === 0 ? (
                <div className="flex min-h-[48dvh] flex-col items-center justify-center gap-3 text-center">
                  <span className="grid size-12 place-items-center rounded-lg border border-border bg-muted text-muted-foreground">
                    <BookOpen className="size-5" aria-hidden="true" />
                  </span>
                  <h2 className="font-serif text-xl font-semibold text-foreground">No chapters included yet</h2>
                  <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                    Add drafts or extract chapters from an existing manuscript using Paper Scraper. Each independent chapter appears here automatically in order.
                  </p>
                </div>
              ) : (
                <article className="space-y-8">
                  <header className="border-b border-border pb-5">
                    <p className="text-xs font-medium text-muted-foreground">
                      Unified manuscript · {assembled.members.length} {assembled.members.length === 1 ? 'section' : 'sections'} · {assembled.wordCount.toLocaleString()} words
                    </p>
                    <h1 className="mt-1.5 font-serif text-3xl font-semibold leading-tight text-foreground">
                      {assembled.title}
                    </h1>
                  </header>

                  {assembled.items.map(item => {
                    const sourceSection = canonicalChapters.find(s => s.id === item.sectionId);
                    const sourceVersion = sourceSection?.versions.find(v => v.versionNumber === item.versionNumber);
                    const extractKey = `${item.sectionId}:${item.versionNumber}`;
                    const isExtracting = !!extractingKeys[extractKey];
                    const externalHref = item.url ? safeWebUrl(item.url) : null;

                    return (
                      <section key={item.sectionId} className="space-y-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border/60 pb-2">
                          <h2 className="font-serif text-xl font-semibold text-foreground">{item.title}</h2>
                          <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                            <span>{item.versionLabel}</span>
                            {item.pageSpan && <span>· {item.pageSpan}</span>}
                            <Link
                              to={`/project/${projectId}/paper/${encodeURIComponent(item.sectionId)}`}
                              className="font-sans font-medium text-primary hover:underline"
                            >
                              Edit chapter
                            </Link>
                          </div>
                        </div>

                        {item.kind === 'text' && item.content ? (
                          <div className="space-y-4 font-serif text-[15px] leading-[1.85] text-foreground">
                            {item.content
                              .split(/\n{2,}/)
                              .map(paragraph => paragraph.trim())
                              .filter(Boolean)
                              .map((paragraph, pIndex) => (
                                <p key={pIndex} className="whitespace-pre-wrap">
                                  {paragraph}
                                </p>
                              ))}
                          </div>
                        ) : item.kind === 'binary-file' ? (
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">
                            <div className="flex min-w-0 items-start gap-2.5">
                              <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                              <div className="min-w-0">
                                <p className="font-medium text-foreground">{item.fileType || 'File'} attachment</p>
                                <p className="mt-0.5 text-xs text-muted-foreground">{item.warning}</p>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              {sourceSection && sourceVersion && (
                                <button
                                  type="button"
                                  disabled={isExtracting}
                                  onClick={() => void handleExtractBinaryChapter(sourceSection, sourceVersion)}
                                  className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-input bg-background px-3 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
                                >
                                  {isExtracting ? (
                                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                                  ) : (
                                    <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
                                  )}
                                  {isExtracting ? 'Extracting…' : 'Extract text into preview'}
                                </button>
                              )}
                              <Link
                                to={`/project/${projectId}/paper/${encodeURIComponent(item.sectionId)}`}
                                className="inline-flex min-h-9 items-center rounded-md px-2.5 text-xs font-semibold text-primary hover:bg-accent"
                              >
                                Open chapter
                              </Link>
                            </div>
                          </div>
                        ) : item.kind === 'link' ? (
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">
                            <p className="text-xs text-muted-foreground">{item.warning}</p>
                            {externalHref && (
                              <a
                                href={externalHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                              >
                                Open external link <ExternalLink className="size-3.5" aria-hidden="true" />
                              </a>
                            )}
                          </div>
                        ) : (
                          <p className="text-sm italic text-muted-foreground">{item.warning}</p>
                        )}
                      </section>
                    );
                  })}

                  {latestComposition && !staleState.stale && (
                    <footer className="flex items-center gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
                      <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      <span>
                        Matches saved release {paperVersionLabel(latestComposition)} ({latestComposition.uploadedAt})
                      </span>
                    </footer>
                  )}
                </article>
              )}
            </DocumentPaperSheet>
          </div>
        </DocumentCanvasShell>
      </div>

      {/* Save / Rename Manuscript Release Dialog */}
      {releaseDialog && (
        <ModalShell
          onClose={() => { if (!savingComposition) setReleaseDialog(null); }}
          busy={savingComposition}
          title={releaseDialog.mode === 'rename' ? 'Rename manuscript release' : 'Save manuscript release'}
          subtitle={
            releaseDialog.mode === 'rename'
              ? 'Update the milestone label or release note for this frozen snapshot.'
              : 'Freeze the currently selected chapter versions as a milestone release for defense or submission.'
          }
          maxWidthClass="max-w-md"
        footer={
          <div className="flex w-full items-center justify-end gap-2">
            <button
              type="button"
              disabled={savingComposition}
              onClick={() => setReleaseDialog(null)}
              className="min-h-10 rounded-lg px-4 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="manuscript-release-form"
              disabled={savingComposition}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              <Save className="size-3.5" aria-hidden="true" />
              {savingComposition
                ? 'Saving…'
                : releaseDialog?.mode === 'rename'
                  ? 'Save changes'
                  : 'Save release'}
            </button>
          </div>
        }
      >
        <form id="manuscript-release-form" onSubmit={e => void handleSaveRelease(e)} className="space-y-4">
          <div>
            <label htmlFor="release-name-input" className="mb-1.5 block text-sm font-semibold text-foreground">
              Milestone name
            </label>
            <input
              id="release-name-input"
              type="text"
              value={releaseNameInput}
              onChange={e => setReleaseNameInput(e.target.value)}
              placeholder="e.g., Proposal Defense, Pre-Oral Draft, Final Manuscript"
              autoFocus
              className="min-h-11 w-full rounded-lg border border-input bg-input-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {RELEASE_PRESETS.map(preset => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setReleaseNameInput(preset)}
                  className={`min-h-8 rounded-md border px-2.5 text-xs font-medium transition-colors ${
                    releaseNameInput === preset
                      ? 'border-primary bg-accent text-accent-foreground'
                      : 'border-border bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="release-note-input" className="mb-1.5 block text-sm font-semibold text-foreground">
              Release notes <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <textarea
              id="release-note-input"
              rows={2}
              value={releaseNoteInput}
              onChange={e => setReleaseNoteInput(e.target.value)}
              placeholder="What makes this milestone ready for review or submission?"
              className="w-full resize-none rounded-lg border border-input bg-input-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          {releaseDialog?.mode === 'create' && assembled.members.length > 0 && (
            <div className="rounded-lg border border-border bg-muted/35 px-3.5 py-2.5 text-xs text-muted-foreground">
              <p className="font-semibold text-foreground tabular-nums">
                Freezing {assembled.members.length} {assembled.members.length === 1 ? 'chapter' : 'chapters'} · {assembled.wordCount.toLocaleString()} words
              </p>
              <p className="mt-1 leading-relaxed">
                {assembled.members.map(m => `${m.title} (v${m.versionNumber})`).join(' · ')}
              </p>
            </div>
          )}
        </form>
        </ModalShell>
      )}

      <GoogleConfirmModal
        open={exportDocConfirmOpen}
        title="Export manuscript to Google Docs?"
        subtitle={
          isConnected
            ? 'Creates a new Google Doc in your connected Google Drive containing the current manuscript text.'
            : 'Sign in with Google first to create a new Google Doc directly in your Drive.'
        }
        confirmLabel={isConnected ? 'Create Google Doc' : 'Connect Google'}
        busy={exportingDoc}
        onCancel={() => { if (!exportingDoc) setExportDocConfirmOpen(false); }}
        onConfirm={async () => {
          setExportingDoc(true);
          try {
            let token = accessToken;
            if (!token) {
              const result = await connect();
              if (!result) return;
              token = result.accessToken;
            }
            const title = isViewingHistory && activeHistoricalSnapshot
              ? `${projectTitle} — ${paperVersionLabel(activeHistoricalSnapshot)}`
              : projectTitle;
            const body = isViewingHistory && activeHistoricalSnapshot
              ? activeHistoricalSnapshot.draftText ?? ''
              : assembled.markdown;
            const created = await createGoogleDocWithText(token, title, body);
            setExportDocConfirmOpen(false);
            toast.success(`Exported "${created.title}" to Google Docs`, {
              description: (
                <a
                  href={created.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium underline"
                >
                  Open in Google Docs
                </a>
              ),
            });
          } catch (err) {
            toast.error(handleApiError(err));
          } finally {
            setExportingDoc(false);
          }
        }}
      >
        <p className="text-muted-foreground">
          {isViewingHistory && activeHistoricalSnapshot ? (
            <>Creates a Google Doc for release <strong className="text-foreground">{paperVersionLabel(activeHistoricalSnapshot)}</strong>.</>
          ) : (
            <>Creates a Google Doc with <strong className="text-foreground">{assembled.members.length}</strong> included chapters ({assembled.wordCount.toLocaleString()} words).</>
          )}
        </p>
      </GoogleConfirmModal>
    </div>
  );
}
