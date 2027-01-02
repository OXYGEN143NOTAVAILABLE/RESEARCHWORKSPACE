import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  ExternalLink,
  GitCompareArrows,
  Loader2,
  X,
} from 'lucide-react';
import { paperVersionLabel, type PaperSection, type PaperVersion } from '../data/paper';
import { getFile, safeWebUrl } from '../utils/api';
import { extractDocumentFromBlob } from '../utils/documentExtractor';
import { diffVersionTexts, type DiffParagraphBlock } from '../utils/versionDiff';
import { FilterSegmentedBar, InlineMetaRow } from './ui/WorkspacePrimitives';

interface VersionCompareViewProps {
  section: PaperSection;
  projectId: number;
  initialBaseVersion?: number;
  initialCompareVersion?: number;
  onClose: () => void;
}

type ExtractState =
  | { status: 'loading' }
  | { status: 'ready'; text: string }
  | { status: 'unsupported'; reason: string; url?: string | null }
  | { status: 'error'; reason: string };

export function VersionCompareView({
  section,
  projectId,
  initialBaseVersion,
  initialCompareVersion,
  onClose,
}: VersionCompareViewProps) {
  // Default: compare previous version (base) against latest version (compare)
  const defaultCompare = initialCompareVersion ?? section.versions[0]?.versionNumber ?? 1;
  const defaultBase =
    initialBaseVersion ??
    section.versions.find(v => v.versionNumber !== defaultCompare)?.versionNumber ??
    defaultCompare;

  const [baseNum, setBaseNum] = useState<number>(defaultBase);
  const [compareNum, setCompareNum] = useState<number>(defaultCompare);
  const [layoutMode, setLayoutMode] = useState<'unified' | 'split'>('unified');
  const [changesOnly, setChangesOnly] = useState(false);

  const [baseState, setBaseState] = useState<ExtractState>({ status: 'loading' });
  const [compareState, setCompareState] = useState<ExtractState>({ status: 'loading' });
  const textCache = useRef<Map<string, string>>(new Map());

  // Sync defaults if section changes
  useEffect(() => {
    const newest = initialCompareVersion ?? section.versions[0]?.versionNumber ?? 1;
    const prev =
      initialBaseVersion ??
      section.versions.find(v => v.versionNumber !== newest)?.versionNumber ??
      newest;
    setCompareNum(newest);
    setBaseNum(prev);
  }, [section.id, initialBaseVersion, initialCompareVersion, section.versions]);

  const baseVersion = section.versions.find(v => v.versionNumber === baseNum);
  const compareVersion = section.versions.find(v => v.versionNumber === compareNum);

  useEffect(() => {
    const controller = new AbortController();
    let alive = true;

    async function loadVersionText(
      version: PaperVersion | undefined,
      setState: React.Dispatch<React.SetStateAction<ExtractState>>,
    ) {
      if (!version) {
        setState({ status: 'error', reason: 'Selected version is unavailable.' });
        return;
      }
      if (version.type === 'draft') {
        setState({ status: 'ready', text: version.draftText ?? '' });
        return;
      }
      if (version.type === 'link') {
        setState({
          status: 'unsupported',
          reason: 'External linked documents are hosted outside Research Workspace and cannot be compared locally.',
          url: safeWebUrl(version.url),
        });
        return;
      }
      if (!version.fileId) {
        setState({ status: 'error', reason: 'No stored file is attached to this version.' });
        return;
      }
      const cacheKey = `${version.fileId}:${version.versionNumber}`;
      const cached = textCache.current.get(cacheKey);
      if (cached !== undefined) {
        setState({ status: 'ready', text: cached });
        return;
      }

      setState({ status: 'loading' });
      try {
        const blob = await getFile(version.fileId, controller.signal, projectId);
        if (!alive || controller.signal.aborted) return;
        const ext = (version.fileType ?? 'pdf').toLowerCase();
        const extracted = await extractDocumentFromBlob(blob, `${section.title}.${ext}`, version.fileType);
        if (!alive || controller.signal.aborted) return;
        const text = extracted.pages
          .map(page => page.text.trim())
          .filter(Boolean)
          .join('\n\n');
        textCache.current.set(cacheKey, text);
        setState({ status: 'ready', text });
      } catch (err) {
        if (!alive || controller.signal.aborted) return;
        setState({
          status: 'error',
          reason: err instanceof Error ? err.message : 'Could not extract readable text from this file.',
        });
      }
    }

    void loadVersionText(baseVersion, setBaseState);
    void loadVersionText(compareVersion, setCompareState);

    return () => {
      alive = false;
      controller.abort();
    };
  }, [baseVersion, compareVersion, projectId, section.title]);

  const diff = useMemo(() => {
    if (baseState.status !== 'ready' || compareState.status !== 'ready') return null;
    return diffVersionTexts(baseState.text, compareState.text);
  }, [baseState, compareState]);

  const visibleBlocks: DiffParagraphBlock[] = useMemo(() => {
    if (!diff) return [];
    if (!changesOnly) return diff.blocks;
    return diff.blocks.filter(b => b.kind !== 'equal');
  }, [diff, changesOnly]);

  const handleSwap = () => {
    setBaseNum(compareNum);
    setCompareNum(baseNum);
  };

  const isLoading = baseState.status === 'loading' || compareState.status === 'loading';
  const blockingIssue =
    baseState.status === 'unsupported' || baseState.status === 'error'
      ? { label: `v${baseNum}`, state: baseState }
      : compareState.status === 'unsupported' || compareState.status === 'error'
        ? { label: `v${compareNum}`, state: compareState }
        : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background">
      {/* Diff toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border bg-card px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <GitCompareArrows className="size-4 text-primary" aria-hidden="true" />
            Compare versions
          </span>

          <div className="flex flex-wrap items-center gap-1.5">
            <label className="sr-only" htmlFor="compare-base-version">
              Base version
            </label>
            <select
              id="compare-base-version"
              aria-label="Base version"
              value={baseNum}
              onChange={e => setBaseNum(Number(e.target.value))}
              className="h-9 max-w-[12rem] rounded-lg border border-input bg-background px-2.5 text-xs font-medium text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              {section.versions.map(v => (
                <option key={v.versionNumber} value={v.versionNumber}>
                  Base: v{v.versionNumber} · {v.uploadedAt}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap base and target versions"
              title="Swap versions"
              className="grid size-9 place-items-center rounded-lg border border-input bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ArrowLeftRight className="size-3.5" aria-hidden="true" />
            </button>

            <label className="sr-only" htmlFor="compare-target-version">
              Compare version
            </label>
            <select
              id="compare-target-version"
              aria-label="Compare version"
              value={compareNum}
              onChange={e => setCompareNum(Number(e.target.value))}
              className="h-9 max-w-[12rem] rounded-lg border border-input bg-background px-2.5 text-xs font-medium text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              {section.versions.map(v => (
                <option key={v.versionNumber} value={v.versionNumber}>
                  Compare: v{v.versionNumber} · {v.uploadedAt}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <FilterSegmentedBar
            label="Diff layout"
            value={layoutMode}
            onChange={setLayoutMode}
            options={[
              { value: 'unified', label: 'Unified' },
              { value: 'split', label: 'Split' },
            ]}
          />

          <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-input bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted">
            <input
              type="checkbox"
              checked={changesOnly}
              onChange={e => setChangesOnly(e.target.checked)}
              className="size-3.5 rounded border-input accent-primary"
            />
            Changes only
          </label>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-input bg-card px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
          >
            <X className="size-3.5" aria-hidden="true" />
            Exit compare
          </button>
        </div>
      </div>

      {/* Summary & metadata bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/35 px-4 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-3 tabular-nums">
          {diff ? (
            <>
              <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                +{diff.addedWords} words
              </span>
              <span className="font-mono font-semibold text-red-700 dark:text-red-400">
                −{diff.removedWords} words
              </span>
              <span className="text-muted-foreground">
                {diff.modifiedParagraphs + diff.addedParagraphs + diff.removedParagraphs} changed · {diff.unchangedParagraphs} unchanged paragraphs
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">Comparing v{baseNum} → v{compareNum}</span>
          )}
        </div>

        {compareVersion?.changeNote && (
          <p className="max-w-md truncate text-muted-foreground" title={compareVersion.changeNote}>
            v{compareNum} note: <span className="text-foreground">{compareVersion.changeNote}</span>
          </p>
        )}
      </div>

      {/* Diff document body */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-4xl">
          {isLoading ? (
            <div className="flex min-h-[42dvh] flex-col items-center justify-center gap-2 rounded-xl border border-border bg-card p-8 text-center">
              <Loader2 className="size-5 animate-spin text-primary" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">Extracting text to compare versions…</p>
              <p className="text-xs text-muted-foreground">Running locally in your browser.</p>
            </div>
          ) : blockingIssue ? (
            <div className="flex min-h-[42dvh] flex-col items-center justify-center gap-3 rounded-xl border border-border bg-card p-8 text-center">
              <GitCompareArrows className="size-6 text-muted-foreground" aria-hidden="true" />
              <h2 className="font-serif text-xl font-semibold text-foreground">
                Cannot diff {blockingIssue.label}
              </h2>
              <p className="max-w-md text-sm text-muted-foreground">{blockingIssue.state.reason}</p>
              {blockingIssue.state.status === 'unsupported' && blockingIssue.state.url && (
                <a
                  href={blockingIssue.state.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                  Open external document <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          ) : diff && !diff.hasChanges ? (
            <div className="flex min-h-[42dvh] flex-col items-center justify-center gap-2.5 rounded-xl border border-border bg-card p-8 text-center">
              <CheckCircle2 className="size-6 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <h2 className="font-serif text-xl font-semibold text-foreground">No text differences</h2>
              <p className="max-w-md text-sm text-muted-foreground">
                {baseNum === compareNum
                  ? `You selected v${baseNum} on both sides. Pick a different base or target version above.`
                  : `v${baseNum} and v${compareNum} have identical extracted text content.`}
              </p>
            </div>
          ) : diff ? (
            <article className="overflow-hidden rounded-xl border border-border bg-card">
              {/* Comparison header */}
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-5 py-3.5">
                <div>
                  <h2 className="font-serif text-lg font-semibold text-foreground">{section.title}</h2>
                  <InlineMetaRow
                    className="mt-0.5"
                    items={[
                      baseVersion ? `Base: ${paperVersionLabel(baseVersion)}` : null,
                      compareVersion ? `Compare: ${paperVersionLabel(compareVersion)}` : null,
                    ]}
                  />
                </div>
              </header>

              {layoutMode === 'unified' ? (
                <div className="divide-y divide-border/70">
                  {visibleBlocks.map((block, index) => (
                    <div
                      key={index}
                      className={`px-5 py-3.5 font-serif text-[15px] leading-[1.8] ${
                        block.kind === 'added'
                          ? 'bg-emerald-500/10 text-foreground'
                          : block.kind === 'removed'
                            ? 'bg-red-500/10 text-foreground'
                            : block.kind === 'modified'
                              ? 'bg-muted/25 text-foreground'
                              : 'text-foreground/85'
                      }`}
                    >
                      <div className="mb-1 flex items-center gap-2 font-sans text-xs tabular-nums text-muted-foreground">
                        {block.kind === 'added' && (
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            + Added paragraph (¶{block.afterIndex})
                          </span>
                        )}
                        {block.kind === 'removed' && (
                          <span className="font-semibold text-red-700 dark:text-red-400">
                            − Removed paragraph (¶{block.beforeIndex})
                          </span>
                        )}
                        {block.kind === 'modified' && (
                          <span className="font-semibold text-foreground">
                            Revised paragraph (¶{block.beforeIndex} → ¶{block.afterIndex})
                          </span>
                        )}
                        {block.kind === 'equal' && (
                          <span>Unchanged (¶{block.afterIndex})</span>
                        )}
                      </div>

                      {block.kind === 'modified' && block.tokens ? (
                        <p className="whitespace-pre-wrap">
                          {block.tokens.map((tok, tIdx) => {
                            if (tok.kind === 'add') {
                              return (
                                <ins
                                  key={tIdx}
                                  className="rounded-xs bg-emerald-500/20 px-0.5 text-foreground no-underline"
                                >
                                  {tok.text}
                                </ins>
                              );
                            }
                            if (tok.kind === 'remove') {
                              return (
                                <del
                                  key={tIdx}
                                  className="rounded-xs bg-red-500/20 px-0.5 text-muted-foreground line-through"
                                >
                                  {tok.text}
                                </del>
                              );
                            }
                            return <React.Fragment key={tIdx}>{tok.text}</React.Fragment>;
                          })}
                        </p>
                      ) : block.kind === 'removed' ? (
                        <p className="whitespace-pre-wrap text-muted-foreground line-through">
                          {block.beforeText}
                        </p>
                      ) : (
                        <p className="whitespace-pre-wrap">{block.afterText ?? block.beforeText}</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                /* Side-by-side Split view */
                <div className="divide-y divide-border/70">
                  <div className="hidden grid-cols-2 border-b border-border bg-muted/40 text-xs font-semibold text-muted-foreground md:grid">
                    <div className="border-r border-border px-5 py-2 tabular-nums">
                      Base · v{baseNum} ({baseVersion?.uploadedAt})
                    </div>
                    <div className="px-5 py-2 tabular-nums">
                      Compare · v{compareNum} ({compareVersion?.uploadedAt})
                    </div>
                  </div>
                  {visibleBlocks.map((block, index) => (
                    <div key={index} className="grid grid-cols-1 md:grid-cols-2">
                      {/* Left (Base / Older) */}
                      <div
                        className={`border-b border-border/60 px-5 py-3.5 font-serif text-[15px] leading-[1.75] md:border-b-0 md:border-r ${
                          block.kind === 'removed' || block.kind === 'modified'
                            ? 'bg-red-500/10 text-foreground'
                            : block.kind === 'added'
                              ? 'bg-muted/20 text-muted-foreground'
                              : 'text-foreground/85'
                        }`}
                      >
                        {block.kind === 'added' ? (
                          <span className="font-sans text-xs italic text-muted-foreground">—</span>
                        ) : block.kind === 'modified' && block.tokens ? (
                          <p className="whitespace-pre-wrap">
                            {block.tokens
                              .filter(t => t.kind !== 'add')
                              .map((tok, tIdx) =>
                                tok.kind === 'remove' ? (
                                  <del
                                    key={tIdx}
                                    className="rounded-xs bg-red-500/20 px-0.5 text-foreground line-through"
                                  >
                                    {tok.text}
                                  </del>
                                ) : (
                                  <React.Fragment key={tIdx}>{tok.text}</React.Fragment>
                                ),
                              )}
                          </p>
                        ) : (
                          <p className="whitespace-pre-wrap">{block.beforeText}</p>
                        )}
                      </div>

                      {/* Right (Compare / Newer) */}
                      <div
                        className={`px-5 py-3.5 font-serif text-[15px] leading-[1.75] ${
                          block.kind === 'added' || block.kind === 'modified'
                            ? 'bg-emerald-500/10 text-foreground'
                            : block.kind === 'removed'
                              ? 'bg-muted/20 text-muted-foreground'
                              : 'text-foreground/85'
                        }`}
                      >
                        {block.kind === 'removed' ? (
                          <span className="font-sans text-xs italic text-muted-foreground">—</span>
                        ) : block.kind === 'modified' && block.tokens ? (
                          <p className="whitespace-pre-wrap">
                            {block.tokens
                              .filter(t => t.kind !== 'remove')
                              .map((tok, tIdx) =>
                                tok.kind === 'add' ? (
                                  <ins
                                    key={tIdx}
                                    className="rounded-xs bg-emerald-500/20 px-0.5 text-foreground no-underline"
                                  >
                                    {tok.text}
                                  </ins>
                                ) : (
                                  <React.Fragment key={tIdx}>{tok.text}</React.Fragment>
                                ),
                              )}
                          </p>
                        ) : (
                          <p className="whitespace-pre-wrap">{block.afterText}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>
          ) : null}
        </div>
      </div>
    </div>
  );
}
