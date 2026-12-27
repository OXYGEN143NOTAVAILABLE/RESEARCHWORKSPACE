import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowUpRight, Bookmark, Copy } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { citationFor, kinds, publicSourceUrl, reuseNotices, type Publication } from './model';
import { isBookmarked, ownWorkIds, readWork, setBookmark, setPublicationVisibility } from './repository';
import { BackToCommons, CommonsFeedback, CommonsFrame, panel, primary, secondary } from './ui';

type Detail = { work: Publication | null; mine: boolean; saved: boolean };

export function PublicationPage() {
  const { publicationId = '' } = useParams();
  const { user } = useAuth();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!user?.id) return;
    const controller = new AbortController();
    const { signal } = controller;
    setDetail(null);
    setError('');
    setMessage('');
    if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(publicationId)) {
      setDetail({ work: null, mine: false, saved: false });
      return;
    }
    void Promise.all([readWork(publicationId, signal), ownWorkIds(signal), isBookmarked(publicationId, signal)])
      .then(([work, ids, saved]) => { if (!signal.aborted) setDetail({ work, saved, mine: ids.includes(publicationId) }); })
      .catch(() => { if (!signal.aborted) setError('Couldn’t load this publication.'); });
    return () => controller.abort();
  }, [publicationId, user?.id, nonce]);

  async function action(run: () => Promise<void>, failure: string) {
    setPending(true);
    setMessage('');
    try { await run(); }
    catch { setMessage(failure); }
    finally { setPending(false); }
  }

  const work = detail?.work;
  const source = work && publicSourceUrl(work.source_url);
  return (
    <CommonsFrame narrow>
      <BackToCommons />
      {error ? <CommonsFeedback retry={() => setNonce(value => value + 1)}>{error}</CommonsFeedback> :
        !detail ? <CommonsFeedback>Loading publication…</CommonsFeedback> :
        !work ? <CommonsFeedback>This publication isn’t available. It may have been unpublished.</CommonsFeedback> : <>
          <header className={`${panel} space-y-3`}>
            <p className="text-sm font-semibold text-accent-foreground">{kinds[work.kind]} · {work.field}{!work.is_published && ' · Unpublished'}</p>
            <h1 className="wrap-anywhere font-serif text-4xl leading-tight sm:text-5xl">{work.title}</h1>
            <p className="wrap-anywhere text-sm text-muted-foreground">{work.author_name}{work.work_year ? ` · ${work.work_year}` : ''} · {reuseNotices[work.reuse_notice]}</p>
            <div className="flex flex-wrap gap-2">
              {source && <a href={source} target="_blank" rel="noopener noreferrer" className={primary}>Open source <ArrowUpRight className="size-4" aria-hidden="true" /></a>}
              {work.is_published && <button type="button" disabled={pending} aria-pressed={detail.saved} className={secondary} onClick={() => void action(async () => {
                await setBookmark(publicationId, !detail.saved);
                setDetail({ ...detail, saved: !detail.saved });
                setMessage(detail.saved ? 'Removed from Saved.' : 'Added to your Commons Saved list.');
              }, 'Couldn’t update your saved items. Try again.')}><Bookmark className="size-4" aria-hidden="true" />{detail.saved ? 'Saved' : 'Save research'}</button>}
              {detail.mine && <>
                <Link to={`/commons/${work.id}/edit`} className={secondary}>Edit listing</Link>
                <button type="button" className={secondary} disabled={pending} onClick={() => void action(async () => {
                  await setPublicationVisibility(work.id, !work.is_published);
                  setDetail({ ...detail, work: { ...work, is_published: !work.is_published } });
                  setMessage(work.is_published ? 'Unpublished. The original external link keeps its own permissions.' : 'Published to signed-in Commons members.');
                }, 'Couldn’t change visibility. Try again.')}>{work.is_published ? 'Unpublish' : 'Republish'}</button>
              </>}
            </div>
          </header>
          <section className={`${panel} space-y-2`}>
            <h2 className="font-serif text-2xl">Abstract</h2>
            <p className="whitespace-pre-wrap wrap-anywhere text-sm leading-6 text-muted-foreground">{work.abstract}</p>
          </section>
          <section className={`${panel} space-y-2`}>
            <h2 className="font-serif text-2xl">Citation</h2>
            <p className="wrap-anywhere text-sm leading-6 text-muted-foreground">{citationFor(work)}</p>
            <button type="button" className={secondary} disabled={pending} onClick={() => void action(async () => {
              await navigator.clipboard.writeText(citationFor(work));
              setMessage('Citation copied.');
            }, 'Clipboard unavailable. Select and copy the citation text instead.')}><Copy className="size-4" aria-hidden="true" /> Copy citation</button>
          </section>
          <p className="text-sm text-muted-foreground">Community-listed research. The Commons does not certify peer review, accuracy, or permission to reuse the source.</p>
          <p role="status" className="text-sm text-muted-foreground">{message}</p>
        </>}
    </CommonsFrame>
  );
}
