import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ArrowRight, Bookmark, BookOpen, Plus, Search } from 'lucide-react';
import { WorkspaceSelect } from '../../components/ui/WorkspacePrimitives';
import { useAuth } from '../../context/AuthContext';
import { kinds, type CommonsView, type Publication } from './model';
import { discoverWorks, ownWorks, PAGE_SIZE, savedWorks, setBookmark, type SavedPublication } from './repository';
import { CommonsFeedback, CommonsFrame, field, panel, primary, secondary } from './ui';

const views: { id: CommonsView; label: string }[] = [
  { id: 'discover', label: 'Discover' }, { id: 'saved', label: 'Saved' }, { id: 'mine', label: 'My publications' },
];
type Results = { works: Publication[]; saved: SavedPublication[]; total: number };

function PublicationCard({ work }: { work: Publication }) {
  return (
    <article className={`${panel} flex min-w-0 flex-col items-start gap-3`}>
      <p className="flex flex-wrap items-center gap-x-2 text-xs font-semibold text-accent-foreground">
        <span>{kinds[work.kind]}</span>
        {!work.is_published && (
          <>
            <span aria-hidden="true" className="text-muted-foreground">·</span>
            <span className="text-muted-foreground">Unpublished</span>
          </>
        )}
      </p>
      <div className="min-w-0 space-y-1">
        <h2 className="wrap-anywhere font-serif text-2xl leading-tight text-foreground">{work.title}</h2>
        <p className="wrap-anywhere text-sm text-muted-foreground">{work.author_name} · {work.field}{work.work_year ? ` · ${work.work_year}` : ''}</p>
      </div>
      <p className="line-clamp-3 wrap-anywhere text-sm leading-6 text-muted-foreground">{work.abstract}</p>
      <Link to={`/commons/${work.id}`} className={`${secondary} mt-auto`} aria-label={`View ${work.title}`}>
        View research <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </article>
  );
}

export function CommonsPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const view: CommonsView = views.find(item => item.id === params.get('view'))?.id ?? 'discover';
  const query = (params.get('q') ?? '').slice(0, 100);
  const kind = params.get('kind') ?? '';
  const page = Math.min(5000, Math.max(0, Math.floor(Number(params.get('page')) || 0)));
  const [input, setInput] = useState(query);
  const [kindInput, setKindInput] = useState(kind);
  const [results, setResults] = useState<Results | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [pending, setPending] = useState<string>();
  const [refresh, setRefresh] = useState(0);

  useEffect(() => setInput(query), [query]);
  useEffect(() => setKindInput(kind), [kind]);
  useEffect(() => {
    if (!user?.id) return;
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setResults(null);
    setError('');
    setActionError('');
    const request: Promise<Results> = view === 'saved'
      ? savedWorks(signal).then(saved => ({ works: [], saved, total: saved.length }))
      : view === 'mine'
        ? ownWorks(signal).then(works => ({ works, saved: [], total: works.length }))
        : discoverWorks({ query, kind, page }, signal).then(({ items, total }) => ({ works: items, saved: [], total }));
    void request.then(data => { if (!signal.aborted) setResults(data); })
      .catch(() => { if (!signal.aborted) setError('Couldn’t load Research Commons right now. Please try again in a moment.'); })
      .finally(() => { if (!signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [user?.id, view, query, kind, page, refresh]);

  function search(nextQuery: string, nextKind: string, nextPage = 0) {
    const next = new URLSearchParams();
    if (nextQuery.trim()) next.set('q', nextQuery.trim());
    if (nextKind) next.set('kind', nextKind);
    if (nextPage) next.set('page', String(nextPage));
    setParams(next);
  }

  async function removeBookmark(id: string) {
    setPending(id);
    setActionError('');
    try {
      await setBookmark(id, false);
      setResults(current => current && ({ ...current, saved: current.saved.filter(item => item.publication_id !== id), total: current.total - 1 }));
    } catch {
      setActionError('Couldn’t remove this item from Saved. Try again.');
    } finally {
      setPending(undefined);
    }
  }

  return (
    <CommonsFrame>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-xl space-y-2">
          <p className="text-sm font-semibold text-accent-foreground">Shared library · Signed-in members only</p>
          <h1 className="font-serif text-4xl tracking-tight sm:text-5xl">Research Commons</h1>
          <p className="text-balance text-sm leading-6 text-muted-foreground">Find and cite research others chose to share. Private projects and paper files stay separate.</p>
        </div>
        <Link className={primary} to="/commons/publish"><Plus className="size-4" aria-hidden="true" /> Publish a link</Link>
      </header>
      <nav aria-label="Commons views" className="flex flex-wrap gap-2 border-b border-border pb-3">
        {views.map(item => <Link key={item.id} to={item.id === 'discover' ? '/commons' : `/commons?view=${item.id}`} aria-current={view === item.id ? 'page' : undefined}
          className={`inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold ${view === item.id ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-muted'}`}>{item.label}</Link>)}
      </nav>
      {view === 'discover' && <form className={`${panel} grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(10rem,auto)_auto]`}
        onSubmit={event => { event.preventDefault(); search(input, new FormData(event.currentTarget).get('kind')?.toString() ?? ''); }}>
        <label className="space-y-1 text-sm font-semibold"><span className="block">Search research</span>
          <input type="search" className={field} value={input} maxLength={100} onChange={event => setInput(event.target.value)} placeholder="Title, author, field, or keyword" />
        </label>
        <div className="space-y-1 text-sm font-semibold"><span className="block">Publication type</span>
          <WorkspaceSelect
            name="kind"
            value={kindInput}
            onValueChange={setKindInput}
            ariaLabel="Publication type"
            options={[
              { value: '', label: 'All types' },
              ...Object.entries(kinds).map(([id, label]) => ({ value: id, label })),
            ]}
            triggerClassName="min-h-11 w-full text-sm font-normal"
          />
        </div>
        <button className={secondary}><Search className="size-4" aria-hidden="true" /> Search</button>
      </form>}
      {actionError && <CommonsFeedback>{actionError}</CommonsFeedback>}
      {loading ? <CommonsFeedback>Loading research…</CommonsFeedback> : error ? <CommonsFeedback retry={() => setRefresh(i => i + 1)}>{error}</CommonsFeedback> : results && (
        <section aria-label="Research results" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p role="status" className="text-sm text-muted-foreground">{results.total} {results.total === 1 ? 'result' : 'results'}</p>
            {view === 'discover' && (query || kind) && <button type="button" className={secondary} onClick={() => { setInput(''); search('', ''); }}>Clear filters</button>}
          </div>
          {!results.total ? <div className={`${panel} space-y-2`}>
            <BookOpen className="size-5 text-accent-foreground" aria-hidden="true" />
            <h2 className="text-base font-semibold">{view === 'mine' ? 'You haven’t published anything yet' : view === 'saved' ? 'No saved research yet' : query || kind ? 'No matching research' : 'No research has been shared yet'}</h2>
            <p className="text-sm text-muted-foreground">{view === 'saved' ? 'Save an item from its research page to find it here later.' : 'Only work that someone has explicitly shared appears in Discover.'}</p>
          </div> : <div className="grid gap-3 md:grid-cols-2">
            {results.works.map(work => <PublicationCard key={work.id} work={work} />)}
            {results.saved.map(item => <div key={item.publication_id} className="space-y-2">
              {item.publication?.is_published ? <PublicationCard work={item.publication} /> : <CommonsFeedback>This publication is no longer available in the Commons.</CommonsFeedback>}
              <button type="button" className={secondary} disabled={!!pending} onClick={() => void removeBookmark(item.publication_id)}><Bookmark className="size-4" aria-hidden="true" />{pending === item.publication_id ? 'Removing…' : 'Remove from Saved'}</button>
            </div>)}
          </div>}
          {view === 'discover' && (page > 0 || results.total > PAGE_SIZE) && <nav aria-label="Result pages" className="flex flex-wrap items-center gap-3">
            <button type="button" className={secondary} disabled={page === 0} onClick={() => search(query, kind, page - 1)}>Previous</button>
            <span className="text-sm text-muted-foreground">Page {page + 1}</span>
            <button type="button" className={secondary} disabled={(page + 1) * PAGE_SIZE >= results.total} onClick={() => search(query, kind, page + 1)}>Next</button>
          </nav>}
        </section>
      )}
    </CommonsFrame>
  );
}
