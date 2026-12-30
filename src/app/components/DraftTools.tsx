import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useBlocker } from 'react-router';
import {
  BookOpen,
  ChevronDown,
  FileText,
  Loader2,
  MessageSquarePlus,
  MessageSquareText,
  RotateCcw,
  Send,
} from 'lucide-react';
import { askAI, getAIProviders, getFile } from '../utils/api';
import type { CommentThread } from '../data/comments';
import { isCanonicalChapterSection, type PaperSection, type PaperVersion } from '../data/paper';
import type { Resource } from '../data/resources';
import type { LibraryItem } from '../data/library';
import { locateQuote } from '../utils/paperAnchors';
import { documentStats } from '../utils/documentViewer';
import { buildDocumentChunks, type DocumentChunk } from '../utils/documentIntelligence';
import { extractDocumentFromBlob } from '../utils/documentExtractor';
import {
  RESEARCH_AI_MODES,
  packGroundedRequest,
  parseGroundedCitations,
  type GroundedSourcePassage,
  type ResearchAIMode,
} from '../utils/groundedAI';
import { DocumentCanvasShell, DocumentPaperSheet, docToolbarButton } from './DocumentCanvasShell';

const action =
  'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground';
const control =
  'inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-input bg-card px-3 text-xs font-semibold text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:text-muted-foreground';
const field =
  'min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring';

export type PaperSelection = { quote: string; anchor: NonNullable<CommentThread['anchor']> };

interface GroundedSourceOption {
  id: string;
  label: string;
  group: 'Chapter' | 'Resource' | 'Library';
  kind: 'draft' | 'file';
  draftText?: string;
  fileId?: string;
  fileType?: string;
  startPage?: number;
  endPage?: number;
}

interface AIMessageTurn {
  id: string;
  mode: ResearchAIMode;
  question: string;
  answer: string;
  passages: GroundedSourcePassage[];
  insufficientSources?: boolean;
}

export function AskPaperAI({
  projectId,
  selection,
  sections = [],
  resources = [],
  libraryItems = [],
  fullWidth = false,
}: {
  projectId: number;
  selection: string;
  sections?: PaperSection[];
  resources?: Resource[];
  libraryItems?: LibraryItem[];
  fullWidth?: boolean;
}) {
  const [providers, setProviders] = useState<{ id: string; label: string }[]>();
  const [provider, setProvider] = useState('');
  const [mode, setMode] = useState<ResearchAIMode>('source-only');
  const [question, setQuestion] = useState('');
  const [excerpt, setExcerpt] = useState(selection.slice(0, 10000));
  const [turns, setTurns] = useState<AIMessageTurn[]>([]);
  const [activePassageKey, setActivePassageKey] = useState<string | null>(null);
  const [sourcesOpen, setSourcesOpen] = useState(fullWidth);
  const [manualExcerptOpen, setManualExcerptOpen] = useState(!!selection);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [extractingSources, setExtractingSources] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const request = useRef<AbortController | null>(null);

  const sourceOptions = useMemo<GroundedSourceOption[]>(() => {
    const items: GroundedSourceOption[] = [];
    const seenFileIds = new Set<string>();

    for (const sec of sections) {
      if (!isCanonicalChapterSection(sec)) continue;
      const latest = sec.versions[0];
      if (!latest) continue;
      if (latest.type === 'draft' && (latest.draftText ?? '').trim()) {
        items.push({
          id: `chapter:${sec.id}`,
          label: sec.title,
          group: 'Chapter',
          kind: 'draft',
          draftText: latest.draftText ?? '',
          startPage: latest.sourceMapping?.startPage ?? sec.sourceMapping?.startPage ?? 1,
          endPage: latest.sourceMapping?.endPage ?? sec.sourceMapping?.endPage ?? 1,
        });
      } else if (latest.type === 'file' && latest.fileId && ['PDF', 'DOCX', 'PPTX'].includes((latest.fileType ?? '').toUpperCase())) {
        seenFileIds.add(latest.fileId);
        items.push({
          id: `chapter-file:${sec.id}`,
          label: sec.title,
          group: 'Chapter',
          kind: 'file',
          fileId: latest.fileId,
          fileType: latest.fileType,
        });
      }
    }

    for (const res of resources) {
      if (
        res.type === 'file' &&
        res.fileId &&
        !seenFileIds.has(res.fileId) &&
        ['PDF', 'DOCX', 'PPTX'].includes((res.fileType ?? '').toUpperCase())
      ) {
        seenFileIds.add(res.fileId);
        items.push({
          id: `resource:${res.id}`,
          label: res.title,
          group: 'Resource',
          kind: 'file',
          fileId: res.fileId,
          fileType: res.fileType,
        });
      }
    }

    for (const lib of libraryItems) {
      if (
        lib.fileId &&
        !seenFileIds.has(lib.fileId) &&
        ['PDF', 'DOCX', 'PPTX'].includes((lib.fileType ?? '').toUpperCase())
      ) {
        seenFileIds.add(lib.fileId);
        items.push({
          id: `library:${lib.id}`,
          label: lib.title,
          group: 'Library',
          kind: 'file',
          fileId: lib.fileId,
          fileType: lib.fileType,
        });
      }
    }

    return items;
  }, [sections, resources, libraryItems]);

  const [selectedSourceIds, setSelectedSourceIds] = useState<string[] | null>(null);

  const activeSourceIds = useMemo(() => {
    if (selectedSourceIds !== null) {
      const valid = new Set(sourceOptions.map(s => s.id));
      return selectedSourceIds.filter(id => valid.has(id));
    }
    // Default: include all drafted chapters automatically so grounded Q&A works immediately
    return sourceOptions.filter(s => s.group === 'Chapter').map(s => s.id);
  }, [selectedSourceIds, sourceOptions]);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    void getAIProviders(controller.signal)
      .then(({ providers: loaded }) => {
        if (!controller.signal.aborted) {
          setProviders(loaded);
          setProvider(current => (loaded.some(item => item.id === current) ? current : loaded[0]?.id ?? ''));
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('AI settings couldn’t be loaded. Try again after the Edge Function is deployed.');
        }
      });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    if (selection) {
      setExcerpt(selection.slice(0, 10000));
      setManualExcerptOpen(true);
    }
  }, [selection]);

  function toggleSource(id: string) {
    setSelectedSourceIds(prev => {
      const base = prev ?? activeSourceIds;
      return base.includes(id) ? base.filter(item => item !== id) : [...base, id];
    });
  }

  async function buildChunksForSelectedSources(signal: AbortSignal): Promise<DocumentChunk[]> {
    const selected = sourceOptions.filter(opt => activeSourceIds.includes(opt.id));
    const chunks: DocumentChunk[] = [];
    const binarySources = selected.filter(opt => opt.kind === 'file' && opt.fileId);

    for (const opt of selected) {
      if (opt.kind === 'draft' && opt.draftText) {
        const startPage = opt.startPage ?? 1;
        const endPage = opt.endPage ?? startPage;
        const draftChunks = buildDocumentChunks(opt.id, opt.label, [
          {
            sectionTitle: opt.label,
            text: opt.draftText,
            pageStart: startPage,
            pageEnd: endPage,
          },
        ]);
        chunks.push(...draftChunks);
      }
    }

    if (binarySources.length > 0) {
      setExtractingSources(true);
      try {
        for (const opt of binarySources.slice(0, 6)) {
          if (signal.aborted || !opt.fileId) break;
          try {
            const blob = await getFile(opt.fileId, signal, projectId);
            const ext = (opt.fileType ?? 'pdf').toLowerCase();
            const extracted = await extractDocumentFromBlob(blob, `${opt.label}.${ext}`, opt.fileType);
            const fileChunks = extracted.chunks.map(chunk => ({
              ...chunk,
              sourceId: opt.id,
              sourceTitle: opt.label,
            }));
            chunks.push(...fileChunks);
          } catch {
            /* skip unreadable file without breaking Q&A */
          }
        }
      } finally {
        if (!signal.aborted) setExtractingSources(false);
      }
    }

    return chunks;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const userQuery = question.trim();
    if (pending || !provider || !userQuery) return;

    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError('');

    try {
      const chunks = await buildChunksForSelectedSources(controller.signal);
      if (controller.signal.aborted) return;

      const packed = packGroundedRequest(mode, userQuery, chunks, excerpt);

      // Source-only safety guard: never fabricate when selected sources have no matching passages
      if (packed.insufficientSources) {
        const turn: AIMessageTurn = {
          id: `turn-${Date.now().toString(36)}`,
          mode,
          question: userQuery,
          answer:
            'Insufficient source material: none of your currently selected chapters, files, or excerpts contain passages relevant to this question. Select additional sources above, paste a passage, or switch to Research-assisted or Exploratory mode.',
          passages: [],
          insufficientSources: true,
        };
        setTurns(prev => [...prev, turn]);
        setQuestion('');
        return;
      }

      const result = await askAI(projectId, provider, packed.question, packed.excerpt, controller.signal);
      if (!controller.signal.aborted) {
        const turn: AIMessageTurn = {
          id: `turn-${Date.now().toString(36)}`,
          mode,
          question: userQuery,
          answer: result.answer,
          passages: packed.passages,
        };
        setTurns(prev => [...prev, turn]);
        setQuestion('');
      }
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(failure instanceof Error ? failure.message : 'Couldn’t send the request.');
      }
    } finally {
      if (!controller.signal.aborted) {
        setPending(false);
        setExtractingSources(false);
      }
    }
  }

  const modeMeta = RESEARCH_AI_MODES[mode];

  return (
    <section
      className={fullWidth ? 'mx-auto max-w-5xl space-y-5' : 'space-y-3 px-4 py-4'}
      aria-labelledby="paper-ai-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-foreground" id="paper-ai-title">
            <MessageSquareText className="size-4 text-primary" aria-hidden="true" />
            Research AI
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{modeMeta.groundingRule}</p>
        </div>
        {turns.length > 0 && (
          <button
            type="button"
            className={control}
            onClick={() => {
              setTurns([]);
              setActivePassageKey(null);
            }}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Clear
          </button>
        )}
      </div>

      {/* 3-Mode Grounding Selector */}
      <div
        role="tablist"
        aria-label="Research AI mode"
        className="grid grid-cols-3 gap-1 rounded-lg border border-border bg-muted/60 p-1"
      >
        {(Object.keys(RESEARCH_AI_MODES) as ResearchAIMode[]).map(modeKey => {
          const item = RESEARCH_AI_MODES[modeKey];
          const active = mode === modeKey;
          return (
            <button
              key={modeKey}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMode(modeKey)}
              className={`min-h-9 rounded-md px-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {fullWidth ? item.label : item.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Multi-Source Picker (Chapters, Project Resources, Personal Library) */}
      {sourceOptions.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <button
            type="button"
            aria-expanded={sourcesOpen}
            onClick={() => setSourcesOpen(open => !open)}
            className="flex min-h-10 w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-semibold text-foreground hover:bg-muted/60"
          >
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="size-3.5 text-muted-foreground" aria-hidden="true" />
              Sources ({activeSourceIds.length} of {sourceOptions.length} selected)
            </span>
            <ChevronDown
              className={`size-3.5 text-muted-foreground transition-transform ${sourcesOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
          {sourcesOpen && (
            <div className="max-h-48 space-y-1 overflow-y-auto border-t border-border p-2">
              {sourceOptions.map(opt => {
                const checked = activeSourceIds.includes(opt.id);
                return (
                  <label
                    key={opt.id}
                    className="flex min-h-9 cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-xs hover:bg-muted/60"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSource(opt.id)}
                      className="size-3.5 shrink-0 accent-primary"
                    />
                    <span className="min-w-0 flex-1 truncate font-medium text-foreground">{opt.label}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {opt.group}
                      {opt.fileType ? ` · ${opt.fileType}` : ''}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      )}

      {!providers && !error && (
        <p role="status" className="text-sm text-muted-foreground">
          Loading providers…
        </p>
      )}
      {providers?.length === 0 && (
        <p className="rounded-lg border border-border bg-muted p-3 text-sm text-foreground">
          No providers are enabled. A workspace administrator must configure at least one provider.
        </p>
      )}

      {/* Conversation feed */}
      {turns.length > 0 && (
        <div className="space-y-3" aria-live="polite">
          {turns.map(turn => {
            const segments = parseGroundedCitations(turn.answer, turn.passages);
            const selectedPassage = turn.passages.find(
              p => `${turn.id}:${p.label}` === activePassageKey,
            );
            return (
              <article
                key={turn.id}
                className="space-y-2.5 rounded-xl border border-border bg-card p-3.5 text-sm"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border/70 pb-2">
                  <p className="font-semibold text-foreground">{turn.question}</p>
                  <span className="text-xs font-medium text-muted-foreground">
                    {RESEARCH_AI_MODES[turn.mode].label}
                    {turn.passages.length > 0 ? ` · ${turn.passages.length} passages` : ''}
                  </span>
                </div>

                <div className="whitespace-pre-wrap wrap-anywhere leading-relaxed text-foreground">
                  {segments.map((seg, idx) =>
                    seg.type === 'text' ? (
                      <span key={idx}>{seg.text}</span>
                    ) : (
                      <button
                        key={`${seg.label}-${idx}`}
                        type="button"
                        onClick={() =>
                          setActivePassageKey(prev =>
                            prev === `${turn.id}:${seg.label}` ? null : `${turn.id}:${seg.label}`,
                          )
                        }
                        title={
                          seg.passage
                            ? `${seg.passage.sourceTitle} (${seg.passage.pageLabel})`
                            : `Citation ${seg.label}`
                        }
                        className={`mx-0.5 inline-flex items-center rounded px-1.5 py-0.5 font-mono text-xs font-semibold transition-colors ${
                          activePassageKey === `${turn.id}:${seg.label}`
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-accent text-primary hover:bg-primary/15'
                        }`}
                      >
                        [{seg.label}]
                      </button>
                    ),
                  )}
                </div>

                {selectedPassage && (
                  <div className="rounded-lg border border-border bg-muted/60 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-foreground">
                        [{selectedPassage.label}] {selectedPassage.sourceTitle} · {selectedPassage.sectionTitle} ·{' '}
                        {selectedPassage.pageLabel}
                      </p>
                      <button
                        type="button"
                        onClick={() => setActivePassageKey(null)}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        Close
                      </button>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-muted-foreground">
                      {selectedPassage.text}
                    </p>
                  </div>
                )}

                {turn.passages.length > 0 && (
                  <details className="pt-1 text-xs">
                    <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">
                      Supporting passages ({turn.passages.length})
                    </summary>
                    <ul className="mt-2 space-y-1.5">
                      {turn.passages.map(passage => (
                        <li
                          key={passage.label}
                          className="rounded-md border border-border bg-muted/40 px-2.5 py-2"
                        >
                          <p className="font-semibold text-foreground">
                            [{passage.label}] {passage.sourceTitle}{' '}
                            <span className="font-normal text-muted-foreground">
                              · {passage.sectionTitle} · {passage.pageLabel}
                            </span>
                          </p>
                          <p className="mt-1 line-clamp-3 text-muted-foreground">{passage.text}</p>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </article>
            );
          })}
        </div>
      )}

      {!!providers?.length && (
        <form className="grid gap-3 rounded-xl border border-border bg-card p-3.5" onSubmit={submit}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <span>Provider</span>
              <select
                className="h-9 rounded-md border border-input bg-background px-2.5 text-xs font-medium text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                value={provider}
                onChange={event => setProvider(event.target.value)}
                disabled={pending}
              >
                {providers.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => setManualExcerptOpen(open => !open)}
              className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <FileText className="size-3.5" aria-hidden="true" />
              {excerpt.trim() ? 'Excerpt attached' : manualExcerptOpen ? 'Hide excerpt' : 'Add excerpt'}
            </button>
          </div>

          {manualExcerptOpen && (
            <label className="grid gap-1 text-xs font-semibold text-foreground">
              <span>Selected / pasted excerpt (included as [S1])</span>
              <textarea
                className={field}
                value={excerpt}
                onChange={event => setExcerpt(event.target.value)}
                maxLength={10000}
                rows={3}
                placeholder="Optional highlighted or pasted passage…"
              />
            </label>
          )}

          <label className="grid gap-1 text-xs font-semibold text-foreground">
            <span>Question</span>
            <textarea
              className={field}
              value={question}
              onChange={event => setQuestion(event.target.value)}
              required
              maxLength={1600}
              rows={3}
              placeholder={modeMeta.placeholder}
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {extractingSources
                ? 'Extracting passages from selected files…'
                : 'Only retrieved passages and your question are sent to the provider.'}
            </p>
            <div className="flex items-center gap-2">
              {pending && (
                <button
                  type="button"
                  className={control}
                  onClick={() => request.current?.abort()}
                >
                  Cancel
                </button>
              )}
              <button className={action} disabled={pending || !question.trim()}>
                {pending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="size-4" aria-hidden="true" />
                )}
                {pending ? (extractingSources ? 'Reading sources…' : 'Asking…') : 'Ask Research AI'}
              </button>
            </div>
          </div>
        </form>
      )}

      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
          <span>{error}</span>
          {!providers && (
            <button type="button" className={control} onClick={() => setAttempt(value => value + 1)}>
              Retry
            </button>
          )}
        </div>
      )}
    </section>
  );
}

export function WorkspaceDraft({
  version,
  onSave,
  onCheckpoint,
  onCopy,
  onSelection,
  activeAnchor,
  onDirty,
  subtitle,
  leading,
  extraActions,
  banner,
}: {
  version: PaperVersion;
  onSave: (text: string, expected: string) => Promise<void>;
  onCheckpoint: () => Promise<void>;
  onCopy: () => Promise<void>;
  onSelection: (selection: PaperSelection) => void;
  activeAnchor?: CommentThread;
  onDirty: (dirty: boolean) => void;
  subtitle?: string;
  leading?: ReactNode;
  extraActions?: ReactNode;
  banner?: ReactNode;
}) {
  const saved = version.draftText ?? '';
  const [text, setText] = useState(saved);
  const [base, setBase] = useState(saved);
  const [state, setState] = useState<'saved' | 'saving' | 'error'>('saved');
  const [issue, setIssue] = useState('');
  const [selected, setSelected] = useState<PaperSelection>();
  const [retry, setRetry] = useState(0);
  const [checkpointing, setCheckpointing] = useState(false);
  const [zoom, setZoom] = useState('fit');
  const area = useRef<HTMLTextAreaElement>(null);
  const pending = useRef(false);
  const live = useRef(true);
  const saveDraft = useRef(onSave);
  useEffect(() => { saveDraft.current = onSave; }, [onSave]);
  const dirty = text !== base;
  const unsaved = !version.draftSnapshot && (dirty || state === 'saving');
  const blocked = useBlocker(unsaved);
  useEffect(() => { onDirty(unsaved); return () => onDirty(false); }, [unsaved, onDirty]);

  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  useEffect(() => {
    if (!unsaved) return;
    const guard = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [unsaved]);
  useEffect(() => {
    if (!dirty || version.draftSnapshot || pending.current || state === 'error') return;
    const timer = window.setTimeout(() => {
      pending.current = true; setState('saving');
      void saveDraft.current(text, base).then(() => {
        if (live.current) { setBase(text); setState('saved'); setIssue(''); }
      }).catch(error => {
        if (live.current) { setState('error'); setIssue(error instanceof Error ? error.message : 'Couldn’t save this draft.'); }
      }).finally(() => { pending.current = false; });
    }, 800);
    return () => window.clearTimeout(timer);
  }, [base, dirty, retry, state, text, version.draftSnapshot]);
  useEffect(() => {
    if (!dirty && state === 'saved' && saved !== base) {
      setText(saved);
      setBase(saved);
    }
  }, [base, dirty, saved, state]);
  useEffect(() => {
    const anchor = activeAnchor?.anchor;
    const quote = activeAnchor?.quote;
    if (!anchor || anchor.kind !== 'draft' || anchor.version !== version.versionNumber || !quote || !area.current) return;
    const start = locateQuote(area.current.value, quote, anchor.start);
    if (start >= 0) {
      area.current.focus({ preventScroll: true });
      area.current.setSelectionRange(start, start + quote.length);
    }
  }, [activeAnchor, version.versionNumber]);

  function updateSelection() {
    const node = area.current;
    if (!node) return;
    const raw = text.slice(node.selectionStart, node.selectionEnd);
    const quote = raw.trim().slice(0, 2000);
    setSelected(quote ? { quote, anchor: { version: version.versionNumber, kind: 'draft', start: node.selectionStart + raw.length - raw.trimStart().length } } : undefined);
  }

  const stats = useMemo(() => documentStats(text), [text]);
  const scale = zoom === 'fit' ? 1 : Number(zoom);
  const saveStatusText = version.draftSnapshot
    ? 'Read-only snapshot'
    : state === 'saving'
      ? 'Saving…'
      : state === 'error'
        ? 'Not saved'
        : dirty
          ? 'Unsaved changes'
          : 'All changes saved';

  const combinedBanner = (banner || issue || blocked.state === 'blocked') ? (
    <div className="space-y-2">
      {banner}
      {issue && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
          <span>{issue}</span>
          {state === 'error' && (
            <button type="button" className={docToolbarButton} onClick={() => { setState('saved'); setRetry(value => value + 1); }}>
              Retry save
            </button>
          )}
        </div>
      )}
      {blocked.state === 'blocked' && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-foreground">
          <span>This draft has unsaved changes.</span>
          <button type="button" className={docToolbarButton} onClick={() => blocked.reset()}>Keep editing</button>
          <button type="button" className={docToolbarButton} onClick={() => blocked.proceed()}>Leave without saving</button>
        </div>
      )}
    </div>
  ) : undefined;

  return (
    <DocumentCanvasShell
      kind="DRAFT"
      subtitle={subtitle}
      zoom={zoom}
      onZoomChange={setZoom}
      leading={leading}
      ariaLabel="Workspace draft document"
      onPrint={() => window.print()}
      banner={combinedBanner}
      status={
        <span role="status" className="whitespace-nowrap">
          {saveStatusText} · {stats.words.toLocaleString()} {stats.words === 1 ? 'word' : 'words'}
          {stats.pages > 0 ? ` · ~${stats.pages} ${stats.pages === 1 ? 'page' : 'pages'}` : ''}
        </span>
      }
      actions={
        <>
          {selected && (
            <button type="button" className={docToolbarButton} onClick={() => onSelection(selected)}>
              <MessageSquarePlus className="size-4" aria-hidden="true" /> Use selection
            </button>
          )}
          <button
            type="button"
            className={docToolbarButton}
            disabled={checkpointing || unsaved}
            onClick={async () => {
              setCheckpointing(true); setIssue('');
              try { await (version.draftSnapshot ? onCopy() : onCheckpoint()); }
              catch (error) { setIssue(error instanceof Error ? error.message : 'Couldn’t create a version.'); }
              finally { setCheckpointing(false); }
            }}
          >
            {version.draftSnapshot ? 'Edit a copy' : 'Save version'}
          </button>
          {extraActions}
        </>
      }
    >
      <div className="px-3 py-6 sm:px-6 sm:py-8">
        <DocumentPaperSheet zoom={zoom} className="min-h-[70dvh] overflow-hidden">
          <textarea
            ref={area}
            aria-label="Paper draft text"
            readOnly={!!version.draftSnapshot}
            value={text}
            maxLength={100000}
            onSelect={updateSelection}
            onChange={event => {
              setText(event.target.value);
              setSelected(undefined);
              if (state === 'error') { setState('saved'); setIssue(''); }
            }}
            placeholder="Start writing this section…"
            style={{ fontSize: `${Math.round(16 * scale)}px` }}
            className="block min-h-[70dvh] w-full resize-none border-0 bg-transparent px-6 py-8 font-serif leading-[1.75] text-foreground placeholder:text-muted-foreground focus:outline-none sm:px-14 sm:py-14"
          />
        </DocumentPaperSheet>
      </div>
    </DocumentCanvasShell>
  );
}
