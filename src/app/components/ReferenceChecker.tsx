import { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, Globe2, ListChecks, Search } from 'lucide-react';
import { safeWebUrl } from '../utils/api';
import { checkReferences } from '../utils/referenceChecks';
import { parseReferences, REFERENCE_LIMIT, type ParsedReference, type ReferenceReport } from '../utils/references';

type Row = { entry: ParsedReference; report?: ReferenceReport };
export type ReviewedLink = { url: string; title: string };
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:brightness-90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground';
const secondary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-input bg-card px-3 text-sm font-medium text-foreground hover:bg-muted';

function reviewedLink({ entry, report }: Row): ReviewedLink | null {
  const url = safeWebUrl(entry.href ?? report?.suggestedUrl ?? '');
  return url ? { url, title: report?.title || (entry.kind === 'url' ? new URL(url).hostname : entry.value) } : null;
}

export function ReferenceChecker({ onSave }: { onSave?: (links: ReviewedLink[]) => Promise<void> }) {
  const inputId = useId();
  const [input, setInput] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [duplicates, setDuplicates] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function run() {
    setError('');
    setNotice('');
    const { entries, duplicates: ignored } = parseReferences(input);
    if (!entries.length || entries.length > REFERENCE_LIMIT || entries.some(entry => entry.kind === 'url' && entry.value.length > 1800)) {
      setError(!entries.length ? 'Paste at least one reference to check.' : entries.length > REFERENCE_LIMIT ? `Check up to ${REFERENCE_LIMIT} unique references at a time.` : 'One link is longer than 1,800 characters.');
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setRows(entries.map(entry => ({ entry })));
    setDuplicates(ignored);
    setSelected([]);
    setChecking(true);
    try {
      for (let offset = 0; offset < entries.length; offset += 4) {
        const reports = await checkReferences(entries.slice(offset, offset + 4), controller.signal);
        if (controller.signal.aborted) break;
        setRows(previous => previous.map((row, i) => reports[i - offset] ? { ...row, report: reports[i - offset] } : row));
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
    } finally { setSaving(false); }
  }

  const complete = rows.filter(row => row.report).length;
  const evidence = rows.filter(row => row.report?.signals.some(signal => signal.state === 'found')).length;
  return (
    <div className="min-w-0 space-y-5">
      <form onSubmit={event => { event.preventDefault(); void run(); }} className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground"><ListChecks className="size-5" aria-hidden="true" /></span>
          <div>
            <label htmlFor={inputId} className="text-base font-semibold">Paste your bibliography</label>
            <p id={`${inputId}-help`} className="mt-1 text-sm text-muted-foreground">One entry per line. You can mix citations, links, and DOIs. Check up to {REFERENCE_LIMIT} unique entries.</p>
          </div>
        </div>
        <textarea id={inputId} aria-describedby={`${inputId}-help`} value={input} onChange={event => setInput(event.target.value)} readOnly={checking} rows={6} maxLength={18000}
          placeholder={'https://example.org/\n10.1038/nature14539'}
          className="block w-full resize-y rounded-lg border border-input bg-input-background p-3 text-sm leading-6 text-foreground placeholder:text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Use public references only. Lookups send identifiers, citation text, or link paths to public providers, without URL query strings or fragments. No AI is used.</p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className={primary} disabled={checking || saving}><Search className="size-4" aria-hidden="true" />{checking ? 'Checking…' : 'Check references'}</button>
          {checking && <button type="button" className={secondary} onClick={() => request.current?.abort()}>Cancel checks</button>}
        </div>
      </form>

      <section aria-label="Reference results" className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="space-y-2 border-b border-border p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-2xl">Review evidence</h2>
            {onSave && rows.length > 0 && <button type="button" className={primary} disabled={!selected.length || checking || saving} onClick={() => void save()}>{saving ? 'Saving…' : `Add selected (${selected.length})`}</button>}
          </div>
          <p role="status" className="text-sm text-muted-foreground">{rows.length ? `${complete} of ${rows.length} checked · ${evidence} with evidence${duplicates ? ` · ${duplicates} duplicate${duplicates === 1 ? '' : 's'} skipped` : ''}` : 'Results will appear here after you run a check.'}</p>
          <p className="text-sm text-muted-foreground">A registry record, DNS result, or archived copy is evidence—not a verdict. Open the original to check live content, relevance, and credibility.</p>
          {notice && <p role="status" className="text-sm font-medium text-foreground">{notice}</p>}
          {error && <p role="alert" className="text-sm font-semibold text-foreground">{error}</p>}
        </div>
        {rows.length > 0 && <ol className="divide-y divide-border">
          {rows.map((row, index) => {
            const link = reviewedLink(row);
            return <li key={`${row.entry.kind}-${row.entry.value}`} className="space-y-3 p-4 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{row.entry.kind === 'doi' ? 'DOI' : row.entry.kind === 'url' ? 'Web link' : 'Citation'} {index + 1}</p>
                  <p className="mt-1 break-words text-sm text-muted-foreground">{row.entry.citation}</p>
                </div>
                {onSave && link && row.report && <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 text-sm">
                  <input type="checkbox" className="accent-primary" checked={selected.includes(index)} disabled={saving} onChange={() => setSelected(previous => previous.includes(index) ? previous.filter(i => i !== index) : [...previous, index])} aria-label={`Select reference ${index + 1}`} />Select
                </label>}
              </div>
              {row.report ? <ul className="space-y-2">
                {row.report.signals.map(signal => {
                  const href = signal.href && safeWebUrl(signal.href);
                  return <li key={`${signal.source}-${signal.label}`} className="rounded-lg border border-border bg-muted px-3 py-2 text-sm">
                    <p className="font-semibold">{signal.label} <span className="font-normal text-muted-foreground">· {signal.source}</span></p>
                    {signal.detail && <p className="mt-1 break-words text-muted-foreground">{signal.detail}</p>}
                    {href && <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 font-medium text-accent-foreground underline underline-offset-4">Open evidence <ArrowUpRight className="size-4" /></a>}
                  </li>;
                })}
              </ul> : <p className="text-sm text-muted-foreground">{checking ? 'Waiting for checks…' : 'Not checked'}</p>}
              {row.entry.href && link && <a href={link.url} target="_blank" rel="noopener noreferrer" className={secondary}><Globe2 className="size-4" />Open original <span className="sr-only">for reference {index + 1} in a new tab</span></a>}
            </li>;
          })}
        </ol>}
      </section>
    </div>
  );
}

export function ReferenceCheckerPage() {
  return <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-8 sm:py-10">
    <header className="space-y-2">
      <p className="text-sm font-semibold text-muted-foreground">Research tools</p>
      <h1 className="font-serif text-4xl tracking-tight sm:text-5xl">Reference Checker</h1>
      <p className="max-w-xl text-sm leading-6 text-muted-foreground">Review a bibliography against public records, then use the evidence to decide which sources deserve a closer look.</p>
    </header>
    <ReferenceChecker />
  </main>;
}
