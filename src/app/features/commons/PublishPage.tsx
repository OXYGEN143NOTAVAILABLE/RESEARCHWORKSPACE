import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAuth } from '../../context/AuthContext';
import { kinds, publicSourceUrl, reuseNotices, type Publication, type PublicationInput } from './model';
import { ownWorkIds, readWork, savePublication } from './repository';
import { BackToCommons, CommonsFeedback, CommonsFrame, field, panel, primary, secondary } from './ui';

export function PublishPage() {
  const { publicationId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const inFlight = useRef(false);
  const [existing, setExisting] = useState<Publication | null>(null);
  const [accessError, setAccessError] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!publicationId || !user?.id) return;
    setExisting(null);
    setAccessError('');
    const controller = new AbortController();
    const { signal } = controller;
    void ownWorkIds(signal).then(ids => ids.includes(publicationId) ? readWork(publicationId, signal) : null)
      .then(work => {
        if (signal.aborted) return;
        if (work) setExisting(work);
        else setAccessError('Only the publisher can edit this listing.');
      }).catch(() => { if (!signal.aborted) setAccessError('Couldn’t load the listing.'); });
    return () => controller.abort();
  }, [publicationId, user?.id, retry]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();
    const url = publicSourceUrl(text('source_url'));
    if (!url) { setError('Enter a public HTTPS permalink without query parameters or fragments, such as a DOI link.'); return; }
    if (!text('title') || !text('author_name') || !text('field') || !text('abstract') || !form.get('consent')) {
      setError('Complete the required fields and confirm that you have permission to share this listing.');
      return;
    }
    const input: PublicationInput = {
      title: text('title'), author_name: text('author_name'), field: text('field'), abstract: text('abstract'),
      source_url: url, kind: text('kind') as PublicationInput['kind'], reuse_notice: text('reuse_notice') as PublicationInput['reuse_notice'],
      work_year: text('work_year') ? Number(text('work_year')) : null,
    };
    inFlight.current = true;
    setSaving(true);
    setError('');
    try {
      const id = await savePublication(input, publicationId);
      navigate(`/commons/${id}`, { replace: true });
    } catch {
      setError('Couldn’t save the listing. Your form is still here; try again.');
    } finally { setSaving(false); inFlight.current = false; }
  }

  return (
    <CommonsFrame narrow>
      <BackToCommons />
      <header className="space-y-2">
        <h1 className="font-serif text-4xl tracking-tight">{publicationId ? 'Edit research listing' : 'Publish a research link'}</h1>
        <p className="text-sm leading-6 text-muted-foreground">Signed-in Commons members can see the fields you share. No private project, file, or version history is copied.</p>
      </header>
      {publicationId && !existing ? <CommonsFeedback retry={accessError === 'Couldn’t load the listing.' ? () => setRetry(value => value + 1) : undefined}>{accessError || 'Loading the listing…'}</CommonsFeedback> :
        <form key={existing?.id ?? 'new'} className={`${panel} space-y-4`} onSubmit={submit}>
          <fieldset disabled={saving} className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1 text-sm font-semibold sm:col-span-2"><span className="block">Research title</span><input name="title" required maxLength={180} className={field} defaultValue={existing?.title} /></label>
            <label className="block space-y-1 text-sm font-semibold"><span className="block">Author credit</span><input name="author_name" required maxLength={120} className={field} defaultValue={existing?.author_name} /></label>
            <label className="block space-y-1 text-sm font-semibold"><span className="block">Research field</span><input name="field" required maxLength={80} className={field} defaultValue={existing?.field} placeholder="e.g. Environmental science" /></label>
            <label className="block space-y-1 text-sm font-semibold"><span className="block">Publication type</span><select name="kind" className={field} defaultValue={existing?.kind ?? 'thesis'}>{Object.entries(kinds).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
            <label className="block space-y-1 text-sm font-semibold"><span className="block">Year (optional)</span><input name="work_year" type="number" min={1000} max={9999} step={1} className={field} defaultValue={existing?.work_year ?? ''} /></label>
            <label className="block space-y-1 text-sm font-semibold sm:col-span-2"><span className="block">Abstract</span><textarea name="abstract" required maxLength={1600} rows={4} className={field} defaultValue={existing?.abstract} /></label>
            <label className="block space-y-1 text-sm font-semibold sm:col-span-2"><span className="block">Public source link</span><input name="source_url" type="url" required maxLength={1800} className={field} defaultValue={existing?.source_url} placeholder="https://doi.org/…" /><span className="block font-normal text-muted-foreground">Use a permalink without query parameters, fragments, or access tokens.</span></label>
            <label className="block space-y-1 text-sm font-semibold"><span className="block">Reuse terms</span><select name="reuse_notice" className={field} defaultValue={existing?.reuse_notice ?? 'all-rights-reserved'}>{Object.entries(reuseNotices).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
            <label className="flex min-h-11 items-start gap-3 rounded-lg border border-border bg-muted p-3 text-sm leading-6 sm:col-span-2">
              <input type="checkbox" name="consent" required className="mt-1 size-4 shrink-0 accent-primary" />
              <span>I have permission to share this link, author credit, and abstract, and the reuse terms match what the source allows. The link does not contain a private access token.</span>
            </label>
          </fieldset>
          {error && <p role="alert" className="text-sm font-semibold text-foreground">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
            {!saving && <Link className={secondary} to={publicationId ? `/commons/${publicationId}` : '/commons'}>Cancel</Link>}
            <button className={primary} type="submit" disabled={saving}>{saving ? 'Saving…' : publicationId ? 'Save changes' : 'Publish to Commons'}</button>
          </div>
        </form>}
    </CommonsFrame>
  );
}
