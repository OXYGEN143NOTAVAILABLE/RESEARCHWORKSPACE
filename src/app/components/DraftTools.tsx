import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useBlocker } from 'react-router';
import { MessageSquarePlus, Sparkles } from 'lucide-react';
import { askAI, getAIProviders } from '../utils/api';
import type { CommentThread } from '../data/comments';
import type { PaperVersion } from '../data/paper';
import { locateQuote } from '../utils/paperAnchors';

const action = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:bg-muted disabled:text-muted-foreground';
const control = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-input bg-card px-3 text-sm font-semibold text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:text-muted-foreground';
const field = 'min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring';
export type PaperSelection = { quote: string; anchor: NonNullable<CommentThread['anchor']> };

export function AskPaperAI({ projectId, selection }: { projectId: number; selection: string }) {
  const [providers, setProviders] = useState<{ id: string; label: string }[]>();
  const [provider, setProvider] = useState('');
  const [question, setQuestion] = useState('');
  const [excerpt, setExcerpt] = useState(selection.slice(0, 10000));
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    void getAIProviders(controller.signal).then(({ providers }) => {
      if (!controller.signal.aborted) {
        setProviders(providers);
        setProvider(current => providers.some(item => item.id === current) ? current : providers[0]?.id ?? '');
      }
    }).catch(() => { if (!controller.signal.aborted) setError('AI settings couldn’t be loaded. Try again after the Edge Function is deployed.'); });
    return () => controller.abort();
  }, [attempt]);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { if (selection) setExcerpt(selection.slice(0, 10000)); }, [selection]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending || !provider || !question.trim()) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true); setError(''); setAnswer('');
    try {
      const result = await askAI(projectId, provider, question, excerpt, controller.signal);
      if (!controller.signal.aborted) setAnswer(result.answer);
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Couldn’t send the request.');
    } finally { if (!controller.signal.aborted) setPending(false); }
  }

  return <section className="space-y-3 px-4 py-4" aria-labelledby="paper-ai-title">
    <h2 className="flex items-center gap-2 text-base font-semibold" id="paper-ai-title"><Sparkles className="size-4 text-primary" aria-hidden="true" /> Ask AI</h2>
    <p className="text-sm text-muted-foreground">Only the question and excerpt below are sent to the selected provider. Check answers against your sources.</p>
    {!providers && !error && <p role="status" className="text-sm">Loading providers…</p>}
    {providers?.length === 0 && <p className="rounded-lg border border-border bg-muted p-3 text-sm">No providers are enabled. A workspace administrator must configure at least one provider.</p>}
    {!!providers?.length && <form className="grid gap-3" onSubmit={submit}>
      <label className="grid gap-1 text-sm font-medium">AI provider<select className={field} value={provider} onChange={event => setProvider(event.target.value)} disabled={pending}>
        {providers.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></label>
      <label className="grid gap-1 text-sm font-medium">Question<textarea className={field} value={question} onChange={event => setQuestion(event.target.value)} required maxLength={2000} rows={3} placeholder="What could make this paragraph clearer?" /></label>
      <label className="grid gap-1 text-sm font-medium">Excerpt (optional)<textarea className={field} value={excerpt} onChange={event => setExcerpt(event.target.value)} maxLength={10000} rows={4} /></label>
      <button className={action} disabled={pending || !question.trim()}>{pending ? 'Asking…' : 'Send to provider'}</button>
    </form>}
    {error && <p role="alert" className="text-sm text-destructive">{error} {!providers && <button type="button" className={control} onClick={() => setAttempt(value => value + 1)}>Retry</button>}</p>}
    {answer && <div aria-live="polite" className="rounded-lg border border-border bg-muted p-3"><h3 className="mb-2 text-sm font-semibold">AI response</h3><p className="whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed">{answer}</p></div>}
  </section>;
}

export function WorkspaceDraft({ version, onSave, onCheckpoint, onCopy, onSelection, activeAnchor, onDirty }: {
  version: PaperVersion;
  onSave: (text: string, expected: string) => Promise<void>;
  onCheckpoint: () => Promise<void>;
  onCopy: () => Promise<void>;
  onSelection: (selection: PaperSelection) => void;
  activeAnchor?: CommentThread;
  onDirty: (dirty: boolean) => void;
}) {
  const saved = version.draftText ?? '';
  const [text, setText] = useState(saved);
  const [base, setBase] = useState(saved);
  const [state, setState] = useState<'saved' | 'saving' | 'error'>('saved');
  const [issue, setIssue] = useState('');
  const [selected, setSelected] = useState<PaperSelection>();
  const [retry, setRetry] = useState(0);
  const [checkpointing, setCheckpointing] = useState(false);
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

  return <section className="rounded-xl border border-border bg-muted">
    <header className="flex flex-wrap items-center justify-between gap-2 rounded-t-xl border-b border-border bg-card p-2 sm:px-4">
      <p role="status" className="text-sm text-muted-foreground">{version.draftSnapshot ? 'Read-only snapshot' : state === 'saving' ? 'Saving…' : state === 'error' ? 'Not saved' : dirty ? 'Unsaved changes' : 'All changes saved'}</p>
      <div className="flex flex-wrap gap-2">
        {selected && <button type="button" className={control} onClick={() => onSelection(selected)}><MessageSquarePlus className="size-4" aria-hidden="true" /> Use selection</button>}
        <button type="button" className={control} disabled={checkpointing || unsaved} onClick={async () => {
          setCheckpointing(true); setIssue('');
          try { await (version.draftSnapshot ? onCopy() : onCheckpoint()); }
          catch (error) { setIssue(error instanceof Error ? error.message : 'Couldn’t create a version.'); }
          finally { setCheckpointing(false); }
        }}>{version.draftSnapshot ? 'Edit a copy' : 'Save version'}</button>
      </div>
    </header>
    {issue && <p role="alert" className="p-3 text-sm text-destructive">{issue} {state === 'error' && <button type="button" className={control} onClick={() => { setState('saved'); setRetry(value => value + 1); }}>Retry save</button>}</p>}
    {blocked.state === 'blocked' && <div role="alert" className="space-y-2 border-b border-border bg-card p-3">
      <p className="text-sm">This draft has unsaved changes.</p>
      <button type="button" className={control} onClick={() => blocked.reset()}>Keep editing</button>{' '}
      <button type="button" className={control} onClick={() => blocked.proceed()}>Leave without saving</button>
    </div>}
    <div className="p-2 sm:p-5">
      <textarea ref={area} aria-label="Paper draft text" readOnly={!!version.draftSnapshot} value={text}
        maxLength={100000} onSelect={updateSelection} onChange={event => { setText(event.target.value); setSelected(undefined); if (state === 'error') { setState('saved'); setIssue(''); } }}
        placeholder="Start writing this section…" className="mx-auto block min-h-[60dvh] w-full max-w-3xl resize-y rounded-md border border-border bg-card p-4 font-serif text-base leading-7 text-foreground shadow-sm focus-visible:outline-2 focus-visible:outline-ring sm:p-8" />
    </div>
  </section>;
}
