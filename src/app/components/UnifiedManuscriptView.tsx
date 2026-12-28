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
  Save,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import type { PaperSection, PaperVersion } from '../data/paper';
import {
  assembleUnifiedManuscript,
  getCanonicalChapters,
  getManuscriptCompositions,
  isCompositionStale,
  saveManuscriptComposition,
  triggerTextDownload,
} from '../utils/manuscriptComposition';
import { getFile, safeWebUrl } from '../utils/api';
import { extractDocumentFromBlob } from '../utils/documentExtractor';
import { DocumentCanvasShell, DocumentPaperSheet, docToolbarButton } from './DocumentCanvasShell';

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

  async function handleSaveComposition() {
    if (assembled.members.length === 0) {
      toast.error('Include at least one chapter with content before saving a composition.');
      return;
    }
    setSavingComposition(true);
    try {
      let createdVersion = 1;
      await onSaveSections(prev => {
        const result = saveManuscriptComposition(prev, assembled, authorName);
        createdVersion = result.compositionVersion;
        return result.sections;
      });
      setViewingCompositionVersion('live');
      toast.success(`Saved Composition v${createdVersion}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save manuscript composition.');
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
              Latest saved manuscript (Composition v{latestComposition?.compositionMeta?.compositionVersion}) is out of date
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
          onClick={() => void handleSaveComposition()}
          disabled={savingComposition}
          className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          <Save className="size-3.5" aria-hidden="true" />
          {savingComposition ? 'Saving…' : 'Regenerate & save'}
        </button>
      </div>
    ) : isViewingHistory && activeHistoricalSnapshot ? (
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"
      >
        <p>
          Viewing saved read-only snapshot{' '}
          <strong className="font-semibold text-foreground">
            Composition v{activeHistoricalSnapshot.compositionMeta?.compositionVersion ?? activeHistoricalSnapshot.versionNumber}
          </strong>
          {activeHistoricalSnapshot.uploadedAt ? ` · ${activeHistoricalSnapshot.uploadedAt}` : ''}
          {activeHistoricalSnapshot.uploadedBy ? ` · ${activeHistoricalSnapshot.uploadedBy}` : ''}
        </p>
        <button
          type="button"
          onClick={() => setViewingCompositionVersion('live')}
          className="min-h-9 rounded-md border border-input bg-background px-2.5 text-xs font-semibold text-foreground hover:bg-muted"
        >
          Return to live assembly
        </button>
      </div>
    ) : undefined;

  const statusSummary = isViewingHistory
    ? `Snapshot v${activeHistoricalSnapshot?.compositionMeta?.compositionVersion ?? activeHistoricalSnapshot?.versionNumber}`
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

          {/* Historical composition switcher */}
          <div className="border-b border-border px-4 py-3">
            <label className="block text-xs font-semibold text-foreground" htmlFor="manuscript-composition-select">
              <span className="inline-flex items-center gap-1.5">
                <History className="size-3.5 text-muted-foreground" aria-hidden="true" />
                Assembly version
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
                Live assembly ({staleState.stale ? 'Unsaved changes' : latestComposition ? 'Up to date' : 'Draft'})
              </option>
              {compositions.map(comp => {
                const compVer = comp.compositionMeta?.compositionVersion ?? comp.versionNumber;
                return (
                  <option key={compVer} value={String(compVer)}>
                    Composition v{compVer} · {comp.uploadedAt} ({comp.compositionMeta?.includedSections.length ?? 0} sections)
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

                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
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
                              className="h-7 max-w-[10rem] rounded border border-input bg-background px-1.5 text-[11px] font-medium text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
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
                  onClick={() => void handleSaveComposition()}
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {savingComposition ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="size-4" aria-hidden="true" />
                  )}
                  <span>Save composition</span>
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
            </>
          }
        >
          <div className="px-3 py-6 sm:px-6 sm:py-8">
            <DocumentPaperSheet zoom={zoom} className="min-h-[65dvh] px-6 py-10 sm:px-14 sm:py-12">
              {isViewingHistory && activeHistoricalSnapshot ? (
                <article className="space-y-4">
                  <header className="border-b border-border pb-4">
                    <p className="text-xs font-medium text-muted-foreground">
                      Composition v{activeHistoricalSnapshot.compositionMeta?.compositionVersion ?? activeHistoricalSnapshot.versionNumber}
                      {activeHistoricalSnapshot.uploadedAt ? ` · Saved ${activeHistoricalSnapshot.uploadedAt}` : ''}
                    </p>
                    <h1 className="mt-1 font-serif text-3xl font-semibold leading-tight text-foreground">
                      {activeHistoricalSnapshot.title || projectTitle}
                    </h1>
                    {activeHistoricalSnapshot.compositionMeta && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Included:{' '}
                        {activeHistoricalSnapshot.compositionMeta.includedSections
                          .map(member => `${member.title} (v${member.versionNumber})`)
                          .join(' · ')}
                      </p>
                    )}
                  </header>
                  <div className="whitespace-pre-wrap font-serif text-[15px] leading-[1.8] text-foreground">
                    {activeHistoricalSnapshot.draftText}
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
                        Matches saved Composition v{latestComposition.compositionMeta?.compositionVersion} ({latestComposition.uploadedAt})
                      </span>
                    </footer>
                  )}
                </article>
              )}
            </DocumentPaperSheet>
          </div>
        </DocumentCanvasShell>
      </div>
    </div>
  );
}
