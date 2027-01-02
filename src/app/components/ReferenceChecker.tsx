import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  FileCheck2,
  FileSearch,
  FileUp,
  Globe2,
  HelpCircle,
  ListChecks,
  Loader2,
  RotateCw,
  Search,
  X,
} from 'lucide-react';
import { askAI, getAIProviders, getFile, safeWebUrl } from '../utils/api';
import { checkReferences } from '../utils/referenceChecks';
import {
  buildReferenceAuditSummary,
  classifyReferenceItem,
  compareMetadataDiscrepancies,
  detectPossibleDuplicates,
  formatReferenceAuditMarkdown,
  parseReferences,
  REFERENCE_LIMIT,
  shortReferenceIssueTag,
  type ParsedReference,
  type ReferenceAuditItem,
  type ReferenceCategory,
  type ReferenceReport,
} from '../utils/references';
import { useLibraryItems, usePaperSections, useResources } from '../context/AppStore';
import { isCanonicalChapterSection } from '../data/paper';
import { WorkspaceSelect } from './ui/WorkspacePrimitives';
import { extractDocumentFromBlob } from '../utils/documentExtractor';
import type { DocumentChunk } from '../utils/documentIntelligence';
import {
  auditManuscriptReferences,
  buildAccuracyCacheKey,
  buildCitationAccuracyPrompt,
  extractBibliographyBlock,
  extractCitedClaims,
  matchClaimToSources,
  parseCitationAccuracyResponse,
  type CitationAccuracyResult,
  type ClaimSourceMatch,
} from '../utils/manuscriptReferences';

type Row = { entry: ParsedReference; report?: ReferenceReport };
type ResultFilter = 'summary' | 'all' | ReferenceCategory;
export type ReviewedLink = { url: string; title: string };

function categoryMeta(category: ReferenceCategory) {
  switch (category) {
    case 'attention':
      return { label: 'Needs attention', tone: 'text-amber-700 dark:text-amber-400', Icon: AlertTriangle };
    case 'verified':
      return { label: 'Evidence found', tone: 'text-emerald-700 dark:text-emerald-400', Icon: CheckCircle2 };
    case 'incomplete':
      return { label: 'Incomplete', tone: 'text-muted-foreground', Icon: RotateCw };
    default:
      return { label: 'Unverified', tone: 'text-muted-foreground', Icon: HelpCircle };
  }
}

function matchesSubFilter(item: ReferenceAuditItem, resultFilter: ResultFilter, subFilter: string): boolean {
  if (subFilter === 'all') return true;
  if (resultFilter === 'attention') {
    const signals = item.report?.signals ?? [];
    switch (subFilter) {
      case 'metadata':
        return item.discrepancies.length > 0;
      case 'duplicate':
        return item.duplicateRefs.length > 0;
      case 'malformed':
        return Boolean(item.entry.malformedDoi);
      case 'missing':
        return signals.some(
          s =>
            s.label === 'DOI not found in these registries' ||
            s.label === 'Domain not found' ||
            s.label === 'Record marks this work as a retraction notice',
        );
      case 'stub':
        return signals.some(
          s => s.label === 'Incomplete reference' || s.label === 'Not a supported public reference',
        );
      default:
        return true;
    }
  }
  return item.entry.kind === subFilter;
}

const primary =
  'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground';
const secondary =
  'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-input bg-card px-3 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-45';

function reviewedLink({ entry, report }: Row): ReviewedLink | null {
  const url = safeWebUrl(entry.href ?? report?.suggestedUrl ?? '');
  return url ? { url, title: report?.title || (entry.kind === 'url' ? new URL(url).hostname : entry.value) } : null;
}

function verdictMeta(verdict: CitationAccuracyResult['verdict']) {
  switch (verdict) {
    case 'supported':
      return { label: 'Supported', tone: 'text-emerald-700 dark:text-emerald-400' };
    case 'partially-supported':
      return { label: 'Partially supported', tone: 'text-amber-700 dark:text-amber-400' };
    case 'contradicted':
      return { label: 'Contradicted', tone: 'text-red-700 dark:text-red-400' };
    default:
      return { label: 'Source unavailable', tone: 'text-muted-foreground' };
  }
}

export function ReferenceChecker({
  projectId,
  onSave,
}: {
  projectId?: number;
  onSave?: (links: ReviewedLink[]) => Promise<void>;
}) {
  const inputId = useId();
  const manuscriptInputId = useId();
  const [mode, setMode] = useState<'bibliography' | 'manuscript'>('bibliography');

  // Existing Paste Bibliography state (100% preserved)
  const [input, setInput] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [duplicates, setDuplicates] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [resultFilter, setResultFilter] = useState<ResultFilter>('all');
  const [subFilter, setSubFilter] = useState('all');
  const [resultQuery, setResultQuery] = useState('');
  const [inputCollapsed, setInputCollapsed] = useState(false);
  const [topIssuesOpen, setTopIssuesOpen] = useState(true);
  const [expandedIndices, setExpandedIndices] = useState<Set<number>>(() => new Set());
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  const wasCheckingRef = useRef(false);
  useEffect(() => () => request.current?.abort(), []);

  // Audit Manuscript state
  const [paperSections] = usePaperSections(projectId ?? 0);
  const [projectResources] = useResources(projectId ?? 0);
  const [libraryItems] = useLibraryItems();

  const [manuscriptSource, setManuscriptSource] = useState<'project' | 'upload' | 'paste'>(
    projectId ? 'project' : 'upload',
  );
  const [selectedChapterIds, setSelectedChapterIds] = useState<string[] | null>(null);
  const [uploadedManuscriptText, setUploadedManuscriptText] = useState('');
  const [uploadedManuscriptName, setUploadedManuscriptName] = useState('');
  const [extractingUpload, setExtractingUpload] = useState(false);
  const [pastedManuscript, setPastedManuscript] = useState('');
  const [auditFilter, setAuditFilter] = useState<'issues' | 'missing' | 'unused' | 'matched'>('issues');

  // Optional AI Citation Accuracy Analysis state
  const [aiProviders, setAiProviders] = useState<{ id: string; label: string }[]>();
  const [aiProvider, setAiProvider] = useState('');
  const [aiRunning, setAiRunning] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiResults, setAiResults] = useState<CitationAccuracyResult[] | null>(null);
  const [aiCacheHit, setAiCacheHit] = useState(false);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);

  const canonicalChapters = useMemo(
    () =>
      projectId
        ? paperSections.filter(s => isCanonicalChapterSection(s) && s.versions.length > 0)
        : [],
    [paperSections, projectId],
  );

  const activeChapterIds = useMemo(() => {
    if (selectedChapterIds !== null) return selectedChapterIds;
    return canonicalChapters.map(s => s.id);
  }, [canonicalChapters, selectedChapterIds]);

  const activeManuscriptText = useMemo(() => {
    if (manuscriptSource === 'project') {
      return canonicalChapters
        .filter(section => activeChapterIds.includes(section.id))
        .map(section => {
          const latest = section.versions[0];
          const text = latest?.type === 'draft' ? latest.draftText ?? '' : '';
          return text ? `${section.title}\n\n${text}` : '';
        })
        .filter(Boolean)
        .join('\n\n');
    }
    if (manuscriptSource === 'upload') return uploadedManuscriptText;
    return pastedManuscript;
  }, [manuscriptSource, canonicalChapters, activeChapterIds, uploadedManuscriptText, pastedManuscript]);

  const parsedManuscript = useMemo(
    () => extractBibliographyBlock(activeManuscriptText),
    [activeManuscriptText],
  );

  const audit = useMemo(() => {
    if (!activeManuscriptText.trim()) return null;
    return auditManuscriptReferences(parsedManuscript.bodyText, parsedManuscript.bibliographyEntries);
  }, [activeManuscriptText, parsedManuscript]);

  const citedClaims = useMemo(() => {
    if (!parsedManuscript.bodyText.trim()) return [];
    return extractCitedClaims(parsedManuscript.bodyText, undefined, 15);
  }, [parsedManuscript.bodyText]);

  const availableUploadSources = useMemo(() => {
    const resourceFiles = projectId
      ? projectResources
          .filter(r => r.type === 'file' && r.fileId && ['PDF', 'DOCX', 'PPTX'].includes((r.fileType ?? '').toUpperCase()))
          .map(r => ({
            id: `res:${r.id}`,
            fileId: r.fileId!,
            title: r.title,
            fileType: r.fileType ?? 'PDF',
            fingerprint: r.fileId!,
          }))
      : [];
    const libFiles = libraryItems
      .filter(item => item.fileId && ['PDF', 'DOCX', 'PPTX'].includes((item.fileType ?? '').toUpperCase()))
      .map(item => ({
        id: `lib:${item.id}`,
        fileId: item.fileId!,
        title: item.title,
        fileType: item.fileType,
        fingerprint: item.sourceFingerprint ?? item.fileId!,
      }));
    const seen = new Set<string>();
    return [...resourceFiles, ...libFiles].filter(src => {
      if (seen.has(src.fileId)) return false;
      seen.add(src.fileId);
      return true;
    });
  }, [projectId, projectResources, libraryItems]);

  const accuracyCacheKey = useMemo(() => {
    if (!parsedManuscript.bodyText.trim()) return '';
    return buildAccuracyCacheKey(
      parsedManuscript.bodyText,
      availableUploadSources.map(s => s.fingerprint),
    );
  }, [parsedManuscript.bodyText, availableUploadSources]);

  // Restore cached accuracy results if manuscript & sources haven't changed
  useEffect(() => {
    if (!accuracyCacheKey) {
      setAiResults(null);
      setAiCacheHit(false);
      return;
    }
    try {
      const raw = window.localStorage.getItem(accuracyCacheKey);
      if (raw) {
        const parsed = JSON.parse(raw) as CitationAccuracyResult[];
        if (Array.isArray(parsed)) {
          setAiResults(parsed);
          setAiCacheHit(true);
          return;
        }
      }
    } catch {
      /* ignore cache read error */
    }
    setAiResults(null);
    setAiCacheHit(false);
  }, [accuracyCacheKey]);

  // Load AI providers only when the user opens the optional Citation Accuracy Analysis panel
  useEffect(() => {
    if (!aiPanelOpen || !projectId || aiProviders !== undefined) return;
    const controller = new AbortController();
    void getAIProviders(controller.signal)
      .then(({ providers }) => {
        if (!controller.signal.aborted) {
          setAiProviders(providers);
          setAiProvider(curr => (providers.some(p => p.id === curr) ? curr : providers[0]?.id ?? ''));
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setAiError('AI providers could not be loaded right now.');
        }
      });
    return () => controller.abort();
  }, [aiPanelOpen, projectId, aiProviders]);

  const parsedPreview = useMemo(
    () => (input.trim() ? parseReferences(input) : { entries: [], duplicates: 0 }),
    [input],
  );

  async function runChecks(sourceText: string) {
    setError('');
    setNotice('');
    const { entries, duplicates: ignored } = parseReferences(sourceText);
    if (
      !entries.length ||
      entries.length > REFERENCE_LIMIT ||
      entries.some(entry => entry.kind === 'url' && entry.value.length > 1800)
    ) {
      setError(
        !entries.length
          ? 'Paste at least one reference to check.'
          : entries.length > REFERENCE_LIMIT
            ? `Detected ${entries.length} unique references. Check up to ${REFERENCE_LIMIT} at a time.`
            : 'One link is longer than 1,800 characters.',
      );
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setRows(entries.map(entry => ({ entry })));
    setDuplicates(ignored);
    setSelected([]);
    setResultFilter('all');
    setSubFilter('all');
    setResultQuery('');
    setExpandedIndices(new Set());
    setChecking(true);
    try {
      for (let offset = 0; offset < entries.length; offset += 4) {
        if (controller.signal.aborted) break;
        if (offset > 0 && entries.length > 40) {
          await new Promise(resolve => setTimeout(resolve, 120));
          if (controller.signal.aborted) break;
        }
        const reports = await checkReferences(entries.slice(offset, offset + 4), controller.signal);
        if (controller.signal.aborted) break;
        setRows(previous =>
          previous.map((row, i) => (reports[i - offset] ? { ...row, report: reports[i - offset] } : row)),
        );
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not complete checks.');
    } finally {
      if (request.current === controller) {
        setChecking(false);
        request.current = null;
      }
    }
  }

  async function retryIncomplete() {
    if (checking || saving) return;
    const indices = annotatedRows.filter(item => item.report && item.category === 'incomplete').map(item => item.index);
    if (!indices.length) return;
    const controller = new AbortController();
    request.current = controller;
    setError('');
    setNotice('');
    setChecking(true);
    try {
      for (let offset = 0; offset < indices.length; offset += 4) {
        if (controller.signal.aborted) break;
        if (offset > 0 && indices.length > 20) {
          await new Promise(resolve => setTimeout(resolve, 120));
          if (controller.signal.aborted) break;
        }
        const batchIndices = indices.slice(offset, offset + 4);
        const batchEntries = batchIndices.map(i => rows[i].entry);
        const reports = await checkReferences(batchEntries, controller.signal);
        if (controller.signal.aborted) break;
        setRows(previous =>
          previous.map((row, i) => {
            const pos = batchIndices.indexOf(i);
            return pos >= 0 && reports[pos] ? { ...row, report: reports[pos] } : row;
          }),
        );
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not retry incomplete checks.');
    } finally {
      if (request.current === controller) {
        setChecking(false);
        request.current = null;
      }
    }
  }

  async function save() {
    if (!onSave || !selected.length) return;
    const links = selected.flatMap(index => {
      const link = reviewedLink(rows[index]);
      return link ? [link] : [];
    });
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await onSave(links);
      setSelected([]);
      setNotice('Selection saved to Resources. Existing links weren’t duplicated.');
    } catch {
      setError('Could not save selected links. Your selection is still here so you can retry.');
    } finally {
      setSaving(false);
    }
  }

  async function handleManuscriptFileChange(file: File | null) {
    if (!file) return;
    setExtractingUpload(true);
    setError('');
    try {
      const extracted = await extractDocumentFromBlob(file, file.name);
      const joined = extracted.pages.map(p => p.text).join('\n\n');
      setUploadedManuscriptText(joined);
      setUploadedManuscriptName(file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that document.');
    } finally {
      setExtractingUpload(false);
    }
  }

  function handleVerifyExtractedBibliography() {
    if (!audit || audit.bibliographyEntries.length === 0) return;
    const bibLines = audit.bibliographyEntries
      .slice(0, REFERENCE_LIMIT)
      .map(e => e.raw)
      .join('\n');
    setInput(bibLines);
    void runChecks(bibLines);
  }

  async function runCitationAccuracyAnalysis(forceRefresh = false) {
    if (!projectId) {
      setAiError('Open Reference Checker inside a project workspace to run optional AI Citation Accuracy Analysis.');
      return;
    }
    if (!aiProvider) {
      setAiError('No AI provider is configured for this workspace.');
      return;
    }
    if (citedClaims.length === 0) {
      setAiError('No sentences with in-text citations were detected in the selected manuscript text.');
      return;
    }
    if (!forceRefresh && aiCacheHit && aiResults) return;

    setAiRunning(true);
    setAiError('');
    try {
      // Lazily extract up to 8 uploaded source papers via the shared Document Intelligence Engine
      const allChunks: DocumentChunk[] = [];
      for (const src of availableUploadSources.slice(0, 8)) {
        try {
          const blob = await getFile(src.fileId, undefined, projectId);
          const ext = (src.fileType ?? 'PDF').toLowerCase();
          const extracted = await extractDocumentFromBlob(blob, `${src.title}.${ext}`, src.fileType ?? 'PDF');
          const chunks = extracted.chunks.map(chunk => ({
            ...chunk,
            sourceId: src.id,
            sourceTitle: src.title,
          }));
          allChunks.push(...chunks);
        } catch {
          /* skip unreadable source file */
        }
      }

      const matches: ClaimSourceMatch[] = citedClaims.map(claim => ({
        claim,
        passages: matchClaimToSources(claim, allChunks),
      }));

      const unavailableResults: CitationAccuracyResult[] = [];
      const verifiableMatches: ClaimSourceMatch[] = [];

      for (const m of matches) {
        if (m.passages.length === 0) {
          unavailableResults.push({
            claimId: m.claim.id,
            sentence: m.claim.sentence,
            citations: m.claim.citations.map(c => c.raw),
            verdict: 'source-unavailable',
            rationale:
              'The cited paper was not found in your uploaded project resources or Personal Library, so verification could not be completed.',
          });
        } else {
          verifiableMatches.push(m);
        }
      }

      // Batch verifiable claims (3 per AI request) to minimize token & quota usage
      const evaluatedMap = new Map<string, CitationAccuracyResult>();
      for (const res of unavailableResults) evaluatedMap.set(res.claimId, res);

      for (let i = 0; i < verifiableMatches.length; i += 3) {
        const batch = verifiableMatches.slice(i, i + 3);
        const { question, excerpt } = buildCitationAccuracyPrompt(batch);
        const response = await askAI(projectId, aiProvider, question, excerpt);
        const parsed = parseCitationAccuracyResponse(response.answer, batch);
        for (const res of parsed) evaluatedMap.set(res.claimId, res);
      }

      const ordered = citedClaims
        .map(c => evaluatedMap.get(c.id))
        .filter((r): r is CitationAccuracyResult => Boolean(r));

      setAiResults(ordered);
      setAiCacheHit(false);
      if (accuracyCacheKey) {
        try {
          window.localStorage.setItem(accuracyCacheKey, JSON.stringify(ordered));
        } catch {
          /* ignore storage quota error */
        }
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Citation accuracy analysis could not be completed.');
    } finally {
      setAiRunning(false);
    }
  }

  const possibleDuplicateMap = useMemo(
    () => detectPossibleDuplicates(rows.map(row => row.entry)),
    [rows],
  );

  const annotatedRows: ReferenceAuditItem[] = useMemo(
    () =>
      rows.map((row, index) => {
        const discrepancies = row.report ? compareMetadataDiscrepancies(row.entry.citation, row.report) : [];
        const duplicateRefs = possibleDuplicateMap.get(index) ?? [];
        const category = classifyReferenceItem(row.entry, row.report, discrepancies, duplicateRefs);
        const issueTag = shortReferenceIssueTag(row.entry, row.report, discrepancies, duplicateRefs, category);
        return { index, entry: row.entry, report: row.report, discrepancies, duplicateRefs, category, issueTag };
      }),
    [rows, possibleDuplicateMap],
  );

  const auditSummary = useMemo(
    () => buildReferenceAuditSummary(annotatedRows, duplicates),
    [annotatedRows, duplicates],
  );
  const counts = auditSummary.counts;

  useEffect(() => {
    if (wasCheckingRef.current && !checking && rows.length > 0) {
      setInputCollapsed(true);
      setResultFilter('summary');
      setSubFilter('all');
      setTopIssuesOpen(auditSummary.topIssues.length <= 8);
    }
    wasCheckingRef.current = checking;
  }, [checking, rows.length, auditSummary.topIssues.length]);

  const filteredRows = useMemo(() => {
    if (resultFilter === 'summary') return [];
    const query = resultQuery.trim().toLowerCase();
    return annotatedRows.filter(item => {
      if (resultFilter !== 'all' && (!item.report || item.category !== resultFilter)) {
        return false;
      }
      if (!matchesSubFilter(item, resultFilter, subFilter)) {
        return false;
      }
      if (!query) return true;
      const haystack = [
        item.entry.citation,
        item.entry.value,
        ...item.discrepancies,
        ...(item.report?.signals.flatMap(s => [s.source, s.label, s.detail ?? '']) ?? []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [annotatedRows, resultFilter, subFilter, resultQuery]);

  const subFilterOptions = useMemo(() => {
    if (resultFilter === 'attention') {
      const options: { value: string; label: string }[] = [
        { value: 'all', label: `All issues (${counts.attention})` },
      ];
      if (counts.metadataMismatches > 0) {
        options.push({ value: 'metadata', label: `Metadata mismatches (${counts.metadataMismatches})` });
      }
      if (counts.possibleDuplicates > 0) {
        options.push({ value: 'duplicate', label: `Possible duplicates (${counts.possibleDuplicates})` });
      }
      if (counts.malformedDois > 0) {
        options.push({ value: 'malformed', label: `Malformed DOIs (${counts.malformedDois})` });
      }
      const missingOrRetraction = counts.missingRecords + counts.retractions;
      if (missingOrRetraction > 0) {
        options.push({ value: 'missing', label: `Not found / retracted (${missingOrRetraction})` });
      }
      if (counts.stubs > 0) {
        options.push({ value: 'stub', label: `Incomplete stubs (${counts.stubs})` });
      }
      return options;
    }
    const base = resultFilter === 'all'
      ? annotatedRows
      : annotatedRows.filter(item => item.report && item.category === resultFilter);
    const doiCount = base.filter(item => item.entry.kind === 'doi').length;
    const urlCount = base.filter(item => item.entry.kind === 'url').length;
    const citationCount = base.filter(item => item.entry.kind === 'citation').length;
    return [
      { value: 'all', label: `All types (${base.length})` },
      ...(doiCount > 0 ? [{ value: 'doi', label: `DOIs (${doiCount})` }] : []),
      ...(urlCount > 0 ? [{ value: 'url', label: `Web links (${urlCount})` }] : []),
      ...(citationCount > 0 ? [{ value: 'citation', label: `Citations (${citationCount})` }] : []),
    ];
  }, [annotatedRows, resultFilter, counts]);

  const allFilteredExpanded =
    filteredRows.length > 0 && filteredRows.every(item => expandedIndices.has(item.index));

  function toggleRow(index: number) {
    setExpandedIndices(prev => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  function toggleAllFiltered() {
    setExpandedIndices(prev => {
      const next = new Set(prev);
      if (allFilteredExpanded) {
        for (const item of filteredRows) next.delete(item.index);
      } else {
        for (const item of filteredRows) next.add(item.index);
      }
      return next;
    });
  }

  function inspectIssue(index: number) {
    setResultFilter('attention');
    setSubFilter('all');
    setResultQuery('');
    setExpandedIndices(prev => {
      const next = new Set(prev);
      next.add(index);
      return next;
    });
    requestAnimationFrame(() => {
      const el = document.getElementById(`ref-row-${inputId}-${index}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus({ preventScroll: true });
    });
  }

  async function copyReport() {
    try {
      await navigator.clipboard.writeText(formatReferenceAuditMarkdown(auditSummary, annotatedRows));
      setError('');
      setNotice('Copied audit report (Markdown) to clipboard.');
    } catch {
      setError('Could not copy report to clipboard in this browser context.');
    }
  }

  function downloadReport() {
    try {
      const blob = new Blob([formatReferenceAuditMarkdown(auditSummary, annotatedRows)], {
        type: 'text/markdown;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'reference-audit-report.md';
      anchor.click();
      URL.revokeObjectURL(url);
      setError('');
      setNotice('Downloaded reference-audit-report.md.');
    } catch {
      setError('Could not download the audit report.');
    }
  }

  const complete = rows.filter(row => row.report).length;
  const evidence = rows.filter(row => row.report?.signals.some(signal => signal.state === 'found')).length;
  const estimatedAiRequests = Math.max(1, Math.ceil(citedClaims.length / 3));

  return (
    <div className="min-w-0 space-y-5">
      {/* Mode switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Reference checker mode"
          className="inline-flex items-center rounded-lg border border-border bg-card p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'bibliography'}
            onClick={() => setMode('bibliography')}
            className={`inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
              mode === 'bibliography'
                ? 'bg-accent text-accent-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <ListChecks className="size-4" aria-hidden="true" />
            Paste bibliography
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'manuscript'}
            onClick={() => setMode('manuscript')}
            className={`inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
              mode === 'manuscript'
                ? 'bg-accent text-accent-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <FileSearch className="size-4" aria-hidden="true" />
            Audit manuscript
          </button>
        </div>
      </div>

      {/* Mode 1: Existing Paste bibliography form (collapsible once results exist) */}
      {mode === 'bibliography' && (
        rows.length > 0 && !checking && inputCollapsed ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
                <ListChecks className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">Bibliography loaded</p>
                <p className="truncate text-xs tabular-nums text-muted-foreground">
                  {rows.length} {rows.length === 1 ? 'reference' : 'references'}
                  {duplicates ? ` · ${duplicates} duplicate${duplicates === 1 ? '' : 's'} skipped` : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-expanded={false}
              className={secondary}
              onClick={() => setInputCollapsed(false)}
            >
              <ChevronDown className="size-4" aria-hidden="true" />
              Edit bibliography
            </button>
          </div>
        ) : (
        <form
          onSubmit={event => {
            event.preventDefault();
            void runChecks(input);
          }}
          className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
                <ListChecks className="size-5" aria-hidden="true" />
              </span>
              <div>
                <label htmlFor={inputId} className="text-base font-semibold text-foreground">
                  Paste your bibliography
                </label>
                <p id={`${inputId}-help`} className="mt-1 text-sm text-muted-foreground">
                  Paste citations, links, or DOIs—wrapped multi-line entries from PDFs or Word are merged automatically. Up to {REFERENCE_LIMIT} unique entries per check.
                </p>
              </div>
            </div>
            {rows.length > 0 && !checking && (
              <button
                type="button"
                aria-expanded={true}
                className={secondary}
                onClick={() => setInputCollapsed(true)}
              >
                <ChevronDown className="size-4 rotate-180" aria-hidden="true" />
                Hide input
              </button>
            )}
          </div>
          <textarea
            id={inputId}
            aria-describedby={`${inputId}-help`}
            value={input}
            onChange={event => setInput(event.target.value)}
            readOnly={checking}
            rows={6}
            maxLength={200000}
            placeholder={'https://example.org/\n10.1038/nature14539'}
            className="block w-full resize-y rounded-lg border border-input bg-input-background p-3 text-sm leading-6 text-foreground placeholder:text-muted-foreground"
          />
          <p className="text-sm text-muted-foreground">
            Public references only — checks Crossref, DataCite, OpenAlex, DNS, and Wayback without URL query strings. No AI is used.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className={primary} disabled={checking || saving}>
              <Search className="size-4" aria-hidden="true" />
              {checking ? (rows.length ? `Checking ${complete} of ${rows.length}…` : 'Checking…') : 'Check references'}
            </button>
            {checking && (
              <button type="button" className={secondary} onClick={() => request.current?.abort()}>
                Cancel checks
              </button>
            )}
            {!checking && input.trim() && (
              <button
                type="button"
                className={secondary}
                onClick={() => {
                  setInput('');
                  setInputCollapsed(false);
                  setError('');
                  setNotice('');
                }}
              >
                <X className="size-4" aria-hidden="true" />
                Clear
              </button>
            )}
            {input.trim() && (
              <span
                className={`text-xs tabular-nums ${
                  parsedPreview.entries.length > REFERENCE_LIMIT
                    ? 'font-medium text-destructive'
                    : 'text-muted-foreground'
                }`}
              >
                {parsedPreview.entries.length > REFERENCE_LIMIT
                  ? `${parsedPreview.entries.length} references detected — split into batches of up to ${REFERENCE_LIMIT}.`
                  : `${parsedPreview.entries.length} ${parsedPreview.entries.length === 1 ? 'reference' : 'references'} detected${
                      parsedPreview.duplicates
                        ? ` · ${parsedPreview.duplicates} duplicate${parsedPreview.duplicates === 1 ? '' : 's'} skipped`
                        : ''
                    }`}
              </span>
            )}
          </div>
        </form>
        )
      )}

      {/* Mode 2: Audit manuscript (in-text ↔ bibliography + optional AI citation accuracy) */}
      {mode === 'manuscript' && (
        <div className="space-y-5">
          <section className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-foreground">Manuscript source</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Cross-check in-text citations against your References list to catch missing entries, unused references, and year mismatches.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {projectId && (
                  <button
                    type="button"
                    aria-pressed={manuscriptSource === 'project'}
                    onClick={() => setManuscriptSource('project')}
                    className={`min-h-11 rounded-md border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                      manuscriptSource === 'project'
                        ? 'border-primary bg-accent text-accent-foreground'
                        : 'border-input bg-background text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Project chapters
                  </button>
                )}
                <button
                  type="button"
                  aria-pressed={manuscriptSource === 'upload'}
                  onClick={() => setManuscriptSource('upload')}
                  className={`min-h-11 rounded-md border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                    manuscriptSource === 'upload'
                      ? 'border-primary bg-accent text-accent-foreground'
                      : 'border-input bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Upload PDF / DOCX
                </button>
                <button
                  type="button"
                  aria-pressed={manuscriptSource === 'paste'}
                  onClick={() => setManuscriptSource('paste')}
                  className={`min-h-11 rounded-md border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                    manuscriptSource === 'paste'
                      ? 'border-primary bg-accent text-accent-foreground'
                      : 'border-input bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Paste manuscript
                </button>
              </div>
            </div>

            {manuscriptSource === 'project' && (
              <div className="space-y-2">
                {canonicalChapters.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No drafted chapters with text found in this project yet. Write a chapter draft, run Paper Scraper, or upload a manuscript file.
                  </p>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      Select chapters to audit (supporting selected-chapter or full-manuscript analysis):
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {canonicalChapters.map(chapter => {
                        const checked = activeChapterIds.includes(chapter.id);
                        return (
                          <label
                            key={chapter.id}
                            className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                setSelectedChapterIds(prev => {
                                  const base = prev ?? canonicalChapters.map(c => c.id);
                                  return base.includes(chapter.id)
                                    ? base.filter(id => id !== chapter.id)
                                    : [...base, chapter.id];
                                });
                              }}
                              className="accent-primary"
                            />
                            {chapter.title}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {manuscriptSource === 'upload' && (
              <div className="flex flex-wrap items-center gap-3">
                <label className={`${secondary} cursor-pointer`}>
                  <FileUp className="size-4" aria-hidden="true" />
                  <span>{extractingUpload ? 'Extracting text…' : 'Choose PDF or DOCX'}</span>
                  <input
                    type="file"
                    accept=".pdf,.docx"
                    className="sr-only"
                    onChange={event => void handleManuscriptFileChange(event.currentTarget.files?.[0] ?? null)}
                  />
                </label>
                {uploadedManuscriptName && (
                  <span className="text-xs text-muted-foreground">
                    Loaded <strong className="font-semibold text-foreground">{uploadedManuscriptName}</strong>
                  </span>
                )}
              </div>
            )}

            {manuscriptSource === 'paste' && (
              <div>
                <label htmlFor={manuscriptInputId} className="sr-only">
                  Paste full manuscript text including References section
                </label>
                <textarea
                  id={manuscriptInputId}
                  value={pastedManuscript}
                  onChange={event => setPastedManuscript(event.target.value)}
                  rows={7}
                  placeholder={'Paste manuscript paragraphs with in-text citations like (Smith, 2021) or [1], followed by a References heading and entries…'}
                  className="block w-full resize-y rounded-lg border border-input bg-input-background p-3 text-sm leading-6 text-foreground placeholder:text-muted-foreground"
                />
              </div>
            )}
          </section>

          {/* Deterministic Audit Summary */}
          {audit && (
            <section aria-label="Manuscript citation audit" className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="space-y-4 border-b border-border p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-2xl text-foreground">Standard citation audit</h2>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {parsedManuscript.hasHeading
                        ? 'Detected a References section and cross-checked in-text citations deterministically.'
                        : 'No standalone "References" heading detected yet. Include a References section to compare against in-text citations.'}
                    </p>
                  </div>
                  {audit.bibliographyEntries.length > 0 && (
                    <button
                      type="button"
                      onClick={handleVerifyExtractedBibliography}
                      disabled={checking}
                      className={primary}
                    >
                      <Search className="size-4" aria-hidden="true" />
                      {checking ? 'Verifying…' : `Verify ${Math.min(audit.bibliographyEntries.length, REFERENCE_LIMIT)} bibliography entries`}
                    </button>
                  )}
                </div>

                <dl className="grid grid-cols-2 gap-px rounded-lg border border-border bg-border sm:grid-cols-4">
                  <div className="bg-card p-3">
                    <dt className="text-xs text-muted-foreground">In-text citations</dt>
                    <dd className="mt-1 text-xl font-semibold tabular-nums text-foreground">
                      {audit.inTextCitations.length}
                      <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                        ({audit.inTextOccurrenceCount} total)
                      </span>
                    </dd>
                  </div>
                  <div className="bg-card p-3">
                    <dt className="text-xs text-muted-foreground">Bibliography entries</dt>
                    <dd className="mt-1 text-xl font-semibold tabular-nums text-foreground">
                      {audit.bibliographyEntries.length}
                    </dd>
                  </div>
                  <div className="bg-card p-3">
                    <dt className="text-xs text-muted-foreground">Missing from bibliography</dt>
                    <dd className={`mt-1 text-xl font-semibold tabular-nums ${audit.missingFromBibliography.length > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-foreground'}`}>
                      {audit.missingFromBibliography.length}
                    </dd>
                  </div>
                  <div className="bg-card p-3">
                    <dt className="text-xs text-muted-foreground">Unused references</dt>
                    <dd className={`mt-1 text-xl font-semibold tabular-nums ${audit.unusedReferences.length > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-foreground'}`}>
                      {audit.unusedReferences.length}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['issues', `All issues (${audit.missingFromBibliography.length + audit.unusedReferences.length + audit.matched.filter(m => m.yearMismatch).length})`],
                      ['missing', `Missing (${audit.missingFromBibliography.length})`],
                      ['unused', `Unused (${audit.unusedReferences.length})`],
                      ['matched', `Matched (${audit.matched.length})`],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={auditFilter === key}
                      onClick={() => setAuditFilter(key)}
                      className={`min-h-11 rounded-md px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                        auditFilter === key
                          ? 'bg-accent text-accent-foreground'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-border">
                {(auditFilter === 'issues' || auditFilter === 'missing') &&
                  audit.missingFromBibliography.map(citation => (
                    <div key={`missing-${citation.key}`} className="flex items-start gap-3 px-4 py-3 text-sm sm:px-6">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-foreground">
                          {citation.raw}{' '}
                          <span className="font-normal text-muted-foreground">
                            · Missing from bibliography ({citation.count} {citation.count === 1 ? 'citation' : 'citations'})
                          </span>
                        </p>
                      </div>
                    </div>
                  ))}

                {(auditFilter === 'issues' || auditFilter === 'unused') &&
                  audit.unusedReferences.map(entry => (
                    <div key={`unused-${entry.index}`} className="flex items-start gap-3 px-4 py-3 text-sm sm:px-6">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-muted-foreground">
                          Reference #{entry.index} · Listed in bibliography but never cited in text
                        </p>
                        <p className="mt-0.5 break-words text-sm text-foreground">{entry.raw}</p>
                      </div>
                    </div>
                  ))}

                {(auditFilter === 'issues' || auditFilter === 'matched') &&
                  audit.matched
                    .filter(m => auditFilter === 'matched' || !!m.yearMismatch)
                    .map(match => (
                      <div key={`matched-${match.citation.key}-${match.bibliography.index}`} className="flex items-start gap-3 px-4 py-3 text-sm sm:px-6">
                        {match.yearMismatch ? (
                          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-foreground">
                            {match.citation.raw}{' '}
                            <span className="font-normal text-muted-foreground">
                              → Reference #{match.bibliography.index}
                            </span>
                          </p>
                          {match.yearMismatch && (
                            <p className="mt-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                              {match.yearMismatch}
                            </p>
                          )}
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">{match.bibliography.raw}</p>
                        </div>
                      </div>
                    ))}

                {auditFilter === 'issues' &&
                  audit.missingFromBibliography.length === 0 &&
                  audit.unusedReferences.length === 0 &&
                  audit.matched.every(m => !m.yearMismatch) && (
                    <p className="px-4 py-5 text-sm text-muted-foreground sm:px-6">
                      No missing citations, unused bibliography entries, or year mismatches detected.
                    </p>
                  )}
              </div>
            </section>
          )}

          {/* Optional AI Citation Accuracy Analysis (Explicit Opt-In) */}
          {audit && (
            <section
              aria-label="Optional AI citation accuracy analysis"
              className="overflow-hidden rounded-xl border border-border bg-card"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 p-4 sm:p-6">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <FileCheck2 className="size-4 text-primary" aria-hidden="true" />
                    <h2 className="text-base font-semibold text-foreground">
                      Citation Accuracy Analysis (Optional AI)
                    </h2>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Checks whether passages from your uploaded source papers actually support claims containing citations. Runs only when requested.
                  </p>
                  <p className="text-xs tabular-nums text-muted-foreground">
                    {citedClaims.length} cited {citedClaims.length === 1 ? 'claim' : 'claims'} ·{' '}
                    {availableUploadSources.length} uploaded source {availableUploadSources.length === 1 ? 'paper' : 'papers'} available ·{' '}
                    Est. {estimatedAiRequests} AI {estimatedAiRequests === 1 ? 'request' : 'requests'} (batched)
                    {aiCacheHit ? ' · Cached result ready' : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAiPanelOpen(open => !open)}
                  aria-expanded={aiPanelOpen}
                  className={secondary}
                >
                  {aiPanelOpen ? 'Hide AI analysis' : 'Configure AI analysis'}
                </button>
              </div>

              {aiPanelOpen && (
                <div className="space-y-4 border-t border-border p-4 sm:p-6">
                  {!projectId ? (
                    <p className="text-sm text-muted-foreground">
                      Open Reference Checker inside a project&apos;s Resources tab to run AI Citation Accuracy Analysis against your project&apos;s uploaded papers.
                    </p>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-end gap-3">
                        {aiProviders && aiProviders.length > 0 && (
                          <div className="grid gap-1 text-xs font-semibold text-foreground">
                            <span>AI provider</span>
                            <WorkspaceSelect
                              value={aiProvider}
                              onValueChange={setAiProvider}
                              options={aiProviders.map(p => ({ value: p.id, label: p.label }))}
                              ariaLabel="AI provider"
                              disabled={aiRunning}
                              triggerClassName="h-11 min-w-44 bg-background"
                            />
                          </div>
                        )}
                        <button
                          type="button"
                          disabled={aiRunning || citedClaims.length === 0 || !aiProvider}
                          onClick={() => void runCitationAccuracyAnalysis(true)}
                          className={primary}
                        >
                          {aiRunning ? (
                            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <FileCheck2 className="size-4" aria-hidden="true" />
                          )}
                          {aiRunning ? 'Analyzing cited claims…' : aiResults ? 'Re-run accuracy analysis' : 'Run citation accuracy analysis'}
                        </button>
                      </div>

                      {aiProviders?.length === 0 && (
                        <p className="text-sm text-muted-foreground">
                          No AI providers are enabled in this workspace.
                        </p>
                      )}
                      {aiError && (
                        <p role="alert" className="text-sm font-medium text-destructive">
                          {aiError}
                        </p>
                      )}

                      {aiResults && aiResults.length > 0 && (
                        <ol className="divide-y divide-border rounded-lg border border-border">
                          {aiResults.map((result, idx) => {
                            const meta = verdictMeta(result.verdict);
                            return (
                              <li key={result.claimId} className="space-y-2 p-4 text-sm">
                                <div className="flex flex-wrap items-baseline justify-between gap-2">
                                  <span className={`text-xs font-semibold ${meta.tone}`}>
                                    Claim {idx + 1} · {meta.label}
                                  </span>
                                  <span className="text-xs text-muted-foreground">
                                    {result.citations.join(', ')}
                                  </span>
                                </div>
                                <p className="text-foreground">“{result.sentence}”</p>
                                <p className="text-xs text-muted-foreground">{result.rationale}</p>
                                {result.supportingPassage && (
                                  <blockquote className="rounded-md border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                                    <p className="font-semibold text-foreground">
                                      {result.supportingPassage.sourceTitle} · {result.supportingPassage.pageLabel}
                                    </p>
                                    <p className="mt-1">{result.supportingPassage.excerpt}</p>
                                  </blockquote>
                                )}
                              </li>
                            );
                          })}
                        </ol>
                      )}
                    </>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* Existing Registry / DNS / OpenAlex / Wayback Review Evidence results (shared by both modes!) */}
      <section aria-label="Reference results" className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="space-y-3 border-b border-border p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-2xl text-foreground">Review evidence</h2>
            <div className="flex flex-wrap items-center gap-2">
              {!checking && complete > 0 && (
                <>
                  <button
                    type="button"
                    className={secondary}
                    onClick={() => void copyReport()}
                  >
                    <Copy className="size-4" aria-hidden="true" />
                    Copy report
                  </button>
                  <button
                    type="button"
                    className={secondary}
                    onClick={downloadReport}
                  >
                    <Download className="size-4" aria-hidden="true" />
                    Download .md
                  </button>
                </>
              )}
              {!checking && counts.incomplete > 0 && (
                <button
                  type="button"
                  className={secondary}
                  disabled={saving}
                  onClick={() => void retryIncomplete()}
                >
                  <RotateCw className="size-4" aria-hidden="true" />
                  Retry incomplete ({counts.incomplete})
                </button>
              )}
              {onSave && rows.length > 0 && (
                <button
                  type="button"
                  className={primary}
                  disabled={!selected.length || checking || saving}
                  onClick={() => void save()}
                >
                  {saving ? 'Saving…' : `Add selected (${selected.length})`}
                </button>
              )}
            </div>
          </div>
          <p role="status" aria-live="polite" className="text-sm tabular-nums text-muted-foreground">
            {rows.length
              ? `${complete} of ${rows.length} checked · ${evidence} with evidence${duplicates ? ` · ${duplicates} duplicate${duplicates === 1 ? '' : 's'} skipped` : ''}`
              : 'Results will appear here after you run a check.'}
          </p>
          {checking && rows.length > 0 && (
            <div
              role="progressbar"
              aria-label="Reference check progress"
              aria-valuemin={0}
              aria-valuemax={rows.length}
              aria-valuenow={complete}
              className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
            >
              <div
                className="h-full bg-primary transition-[width] duration-200 motion-reduce:transition-none"
                style={{ width: `${Math.round((complete / rows.length) * 100)}%` }}
              />
            </div>
          )}
          {complete > 0 && (
            <div className="space-y-3 pt-0.5">
              <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter reference results">
                {(
                  [
                    ['summary', 'Summary'],
                    ['attention', `Needs attention (${counts.attention})`],
                    ['unverified', `Unverified (${counts.unverified})`],
                    ['verified', `Evidence found (${counts.verified})`],
                    ...(counts.incomplete > 0 ? ([['incomplete', `Incomplete (${counts.incomplete})`]] as const) : []),
                    ['all', `All (${rows.length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={resultFilter === key}
                    onClick={() => {
                      setResultFilter(key);
                      setSubFilter('all');
                    }}
                    className={`min-h-11 rounded-md px-3 text-sm font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                      resultFilter === key
                        ? 'bg-accent text-accent-foreground'
                        : key === 'attention' && counts.attention > 0
                          ? 'text-amber-700 hover:bg-muted dark:text-amber-400'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {resultFilter !== 'summary' && (
                <div className="flex flex-wrap items-center gap-2">
                  {subFilterOptions.length > 1 && (
                    <WorkspaceSelect
                      value={subFilter}
                      onValueChange={setSubFilter}
                      options={subFilterOptions}
                      ariaLabel={resultFilter === 'attention' ? 'Filter by issue type' : 'Filter by reference type'}
                      triggerClassName="h-11 min-w-48 bg-background"
                    />
                  )}
                  {rows.length > 8 && (
                    <div className="relative min-w-44 flex-1 sm:max-w-xs">
                      <label htmlFor={`${inputId}-filter`} className="sr-only">
                        Filter checked references
                      </label>
                      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                      <input
                        id={`${inputId}-filter`}
                        type="search"
                        value={resultQuery}
                        onChange={event => setResultQuery(event.target.value)}
                        placeholder="Filter results…"
                        className="h-11 w-full rounded-lg border border-input bg-background pl-9 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      />
                      {resultQuery && (
                        <button
                          type="button"
                          aria-label="Clear filter query"
                          onClick={() => setResultQuery('')}
                          className="absolute right-0.5 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          <X className="size-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}
                  {filteredRows.length > 0 && (
                    <button
                      type="button"
                      className={`${secondary} ml-auto`}
                      onClick={toggleAllFiltered}
                    >
                      <ChevronDown
                        className={`size-4 transition-transform motion-reduce:transition-none ${allFilteredExpanded ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                      {allFilteredExpanded ? 'Collapse all' : 'Expand all'}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
          <p className="text-sm text-muted-foreground">
            A registry record, DNS result, or archived copy is evidence—not a verdict. Open the original to check live content, relevance, and credibility.
          </p>
          {notice && (
            <p role="status" aria-live="polite" className="text-sm font-medium text-foreground">
              {notice}
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm font-semibold text-destructive">
              {error}
            </p>
          )}
        </div>
        {rows.length > 0 && (
          resultFilter === 'summary' && complete > 0 ? (
            <div className="space-y-5 p-4 sm:p-6">
              {/* Readiness Banner */}
              <div
                className={`flex items-start gap-3 rounded-lg border px-4 py-3.5 ${
                  auditSummary.readiness === 'needs-fixes'
                    ? 'border-amber-300/70 bg-amber-50/70 text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-100'
                    : auditSummary.readiness === 'needs-review'
                      ? 'border-border bg-muted/60 text-foreground'
                      : 'border-emerald-300/70 bg-emerald-50/70 text-emerald-950 dark:border-emerald-700/60 dark:bg-emerald-950/30 dark:text-emerald-100'
                }`}
              >
                {auditSummary.readiness === 'needs-fixes' ? (
                  <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                ) : auditSummary.readiness === 'needs-review' ? (
                  <HelpCircle className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                )}
                <div className="min-w-0 space-y-0.5">
                  <p className="text-base font-semibold">{auditSummary.headline}</p>
                  <p className="text-sm opacity-90">{auditSummary.detail}</p>
                </div>
              </div>

              {/* 4-Row Audit Breakdown */}
              <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-background">
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-sm font-semibold text-foreground">Registry &amp; link evidence</p>
                    <p className="text-sm tabular-nums text-muted-foreground">
                      {auditSummary.doiVerified}/{auditSummary.doiTotal} DOIs verified · {auditSummary.webResolved}/{auditSummary.webTotal} domains resolved ({auditSummary.webArchived} archived)
                      {auditSummary.citationMatched > 0 ? ` · ${auditSummary.citationMatched} title matches` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    className={secondary}
                    onClick={() => {
                      setResultFilter('verified');
                      setSubFilter('all');
                    }}
                  >
                    View ({counts.verified})
                  </button>
                </div>

                {(() => {
                  const accuracyCount =
                    counts.metadataMismatches + counts.malformedDois + counts.missingRecords + counts.retractions;
                  const accuracyParts: string[] = [];
                  if (counts.metadataMismatches > 0) {
                    accuracyParts.push(`${counts.metadataMismatches} metadata ${counts.metadataMismatches === 1 ? 'mismatch' : 'mismatches'}`);
                  }
                  if (counts.malformedDois > 0) {
                    accuracyParts.push(`${counts.malformedDois} malformed ${counts.malformedDois === 1 ? 'DOI' : 'DOIs'}`);
                  }
                  if (counts.missingRecords > 0) {
                    accuracyParts.push(`${counts.missingRecords} not found`);
                  }
                  if (counts.retractions > 0) {
                    accuracyParts.push(`${counts.retractions} retraction ${counts.retractions === 1 ? 'notice' : 'notices'}`);
                  }
                  const targetSubFilter =
                    counts.metadataMismatches === accuracyCount && accuracyCount > 0
                      ? 'metadata'
                      : counts.malformedDois === accuracyCount && accuracyCount > 0
                        ? 'malformed'
                        : counts.missingRecords + counts.retractions === accuracyCount && accuracyCount > 0
                          ? 'missing'
                          : 'all';
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="text-sm font-semibold text-foreground">Metadata &amp; DOI accuracy</p>
                        <p className="text-sm tabular-nums text-muted-foreground">
                          {accuracyParts.length > 0 ? accuracyParts.join(' · ') : 'No metadata or DOI errors detected.'}
                        </p>
                      </div>
                      {accuracyCount > 0 && (
                        <button
                          type="button"
                          className={secondary}
                          onClick={() => {
                            setResultFilter('attention');
                            setSubFilter(targetSubFilter);
                          }}
                        >
                          Review ({accuracyCount})
                        </button>
                      )}
                    </div>
                  );
                })()}

                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-sm font-semibold text-foreground">Duplicates &amp; incomplete stubs</p>
                    <p className="text-sm tabular-nums text-muted-foreground">
                      {auditSummary.exactDuplicatesSkipped} exact {auditSummary.exactDuplicatesSkipped === 1 ? 'duplicate' : 'duplicates'} removed · {counts.possibleDuplicates} possible {counts.possibleDuplicates === 1 ? 'duplicate' : 'duplicates'} · {counts.stubs} incomplete {counts.stubs === 1 ? 'stub' : 'stubs'}
                    </p>
                  </div>
                  {(counts.possibleDuplicates > 0 || counts.stubs > 0) && (
                    <button
                      type="button"
                      className={secondary}
                      onClick={() => {
                        setResultFilter('attention');
                        setSubFilter(counts.possibleDuplicates > 0 ? 'duplicate' : 'stub');
                      }}
                    >
                      Review
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-sm font-semibold text-foreground">Manual checks needed</p>
                    <p className="text-sm tabular-nums text-muted-foreground">
                      {counts.unverified} unverified
                      {counts.incomplete > 0 ? ` · ${counts.incomplete} timed out` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {counts.unverified > 0 && (
                      <button
                        type="button"
                        className={secondary}
                        onClick={() => {
                          setResultFilter('unverified');
                          setSubFilter('all');
                        }}
                      >
                        View unverified
                      </button>
                    )}
                    {!checking && counts.incomplete > 0 && (
                      <button
                        type="button"
                        className={secondary}
                        disabled={saving}
                        onClick={() => void retryIncomplete()}
                      >
                        <RotateCw className="size-4" aria-hidden="true" />
                        Retry ({counts.incomplete})
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Collapsible Actionable Issues Panel */}
              {auditSummary.topIssues.length > 0 && (
                <div className="overflow-hidden rounded-lg border border-border bg-card">
                  <button
                    type="button"
                    aria-expanded={topIssuesOpen}
                    onClick={() => setTopIssuesOpen(open => !open)}
                    className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <span className="text-sm font-semibold tabular-nums text-foreground">
                      Actionable issues ({auditSummary.topIssues.length})
                    </span>
                    <ChevronDown
                      className={`size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none ${topIssuesOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                  {topIssuesOpen && (
                    <div className="divide-y divide-border border-t border-border">
                      {auditSummary.topIssues.slice(0, 10).map(issue => (
                        <div key={issue.index} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                                #{issue.index + 1}
                              </span>
                              <span className="rounded bg-amber-100/80 px-1.5 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                                {issue.tag}
                              </span>
                            </div>
                            <p className="truncate text-sm text-foreground">{issue.citationPreview}</p>
                            <p className="text-sm text-muted-foreground">{issue.finding}</p>
                          </div>
                          <button
                            type="button"
                            className={secondary}
                            onClick={() => inspectIssue(issue.index)}
                          >
                            Inspect
                          </button>
                        </div>
                      ))}
                      {auditSummary.topIssues.length > 10 && (
                        <div className="px-4 py-3">
                          <button
                            type="button"
                            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                            onClick={() => {
                              setResultFilter('attention');
                              setSubFilter('all');
                            }}
                          >
                            View all {counts.attention} flagged entries
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-6 sm:px-6">
              <p className="text-sm text-muted-foreground">
                {resultQuery.trim()
                  ? `No references match “${resultQuery.trim()}” with the current filters.`
                  : 'No references in this category.'}
              </p>
              <button
                type="button"
                className={secondary}
                onClick={() => {
                  setResultFilter('all');
                  setSubFilter('all');
                  setResultQuery('');
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <ol className="divide-y divide-border">
              {filteredRows.map(item => {
                const { entry, report, index, discrepancies, duplicateRefs, category, issueTag } = item;
                const row: Row = { entry, report };
                const link = reviewedLink(row);
                const meta = report ? categoryMeta(category) : null;
                const StatusIcon = meta?.Icon;
                const isOpen = expandedIndices.has(index);
                const panelId = `ref-detail-${inputId}-${index}`;
                const kindLabel = entry.kind === 'doi' ? 'DOI' : entry.kind === 'url' ? 'Web link' : 'Citation';
                return (
                  <li key={`${entry.kind}-${entry.value}`}>
                    <div className="flex items-center gap-2 px-3 py-1.5 sm:px-5">
                      {onSave && link && report && (
                        <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-border px-2.5 text-sm font-medium">
                          <input
                            type="checkbox"
                            className="size-4 accent-primary"
                            checked={selected.includes(index)}
                            disabled={saving}
                            onChange={() =>
                              setSelected(previous =>
                                previous.includes(index) ? previous.filter(i => i !== index) : [...previous, index],
                              )
                            }
                            aria-label={`Select reference ${index + 1}`}
                          />
                          <span className="sr-only sm:not-sr-only">Select</span>
                        </label>
                      )}
                      <button
                        id={`ref-row-${inputId}-${index}`}
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => toggleRow(index)}
                        className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                              #{index + 1} · {kindLabel}
                            </span>
                            {meta && StatusIcon && (
                              <span className={`inline-flex items-center gap-1 text-xs font-medium ${meta.tone}`}>
                                <StatusIcon className="size-3.5 shrink-0" aria-hidden="true" />
                                {meta.label}
                              </span>
                            )}
                            {issueTag && (
                              <span className="rounded bg-amber-100/80 px-1.5 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                                {issueTag}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-sm text-foreground">{entry.citation}</p>
                        </div>
                        <ChevronDown
                          className={`size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    </div>

                    {isOpen && (
                      <div
                        id={panelId}
                        role="region"
                        aria-label={`Details for reference ${index + 1}`}
                        className="space-y-3 border-t border-border/60 bg-muted/20 px-4 py-3.5 sm:px-6"
                      >
                        <p className="break-words text-sm leading-6 text-foreground">{entry.citation}</p>

                        {(discrepancies.length > 0 || duplicateRefs.length > 0) && (
                          <div className="space-y-1.5 rounded-lg border border-amber-300/70 bg-amber-50/70 px-3 py-2 text-sm text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-100">
                            {duplicateRefs.length > 0 && (
                              <p className="flex items-start gap-2 font-medium">
                                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                                <span>
                                  Possible duplicate of {duplicateRefs.map(n => `#${n}`).join(', ')} — verify whether these cite the same publication and keep one consistent entry.
                                </span>
                              </p>
                            )}
                            {discrepancies.map(itemText => (
                              <p key={itemText} className="flex items-start gap-2 font-medium">
                                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                                <span>{itemText}</span>
                              </p>
                            ))}
                          </div>
                        )}

                        {report ? (
                          <ul className="space-y-1.5">
                            {report.signals.map(signal => {
                              const href = signal.href && safeWebUrl(signal.href);
                              return (
                                <li
                                  key={`${signal.source}-${signal.label}`}
                                  className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-md border border-border/70 bg-card px-3 py-2 text-sm"
                                >
                                  <p className="min-w-0 flex-1 break-words text-muted-foreground">
                                    <span className="font-semibold text-foreground">{signal.label}</span>
                                    {' · '}
                                    {signal.source}
                                    {signal.detail ? ` — ${signal.detail}` : ''}
                                  </p>
                                  {href && (
                                    <a
                                      href={href}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex min-h-9 shrink-0 items-center gap-0.5 font-medium text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                    >
                                      Open evidence <ArrowUpRight className="size-3.5" aria-hidden="true" />
                                    </a>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        ) : (
                          <p className="text-sm text-muted-foreground">{checking ? 'Waiting for checks…' : 'Not checked'}</p>
                        )}

                        {entry.href && link && (
                          <div>
                            <a
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-input bg-card px-3 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                            >
                              <Globe2 className="size-4" aria-hidden="true" />
                              Open original
                              <ArrowUpRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
                              <span className="sr-only">for reference {index + 1} in a new tab</span>
                            </a>
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          )
        )}
      </section>
    </div>
  );
}

export function ReferenceCheckerPage() {
  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-8 sm:py-10">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-muted-foreground">Research tools</p>
        <h1 className="font-serif text-4xl tracking-tight text-foreground sm:text-5xl">Reference Checker</h1>
        <p className="max-w-xl text-sm leading-6 text-muted-foreground">
          Review a bibliography against public records, audit in-text citations across your manuscript, and optionally verify claim accuracy against uploaded source papers.
        </p>
      </header>
      <ReferenceChecker />
    </main>
  );
}
