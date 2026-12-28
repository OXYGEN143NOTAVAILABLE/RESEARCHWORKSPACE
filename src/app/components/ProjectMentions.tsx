import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { getProjectMentions, type ProjectMention } from '../utils/api';

export function ProjectMentions() {
  const [state, setState] = useState<{ mentions?: ProjectMention[]; failed?: boolean }>({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setState({});
    void getProjectMentions(controller.signal).then(({ mentions }) => {
      if (!controller.signal.aborted) setState({ mentions });
    }).catch(() => { if (!controller.signal.aborted) setState({ failed: true }); });
    return () => controller.abort();
  }, [attempt]);
  return <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-8">
    <h1 className="font-serif text-3xl">Mentions</h1>
    <p className="text-sm text-muted-foreground">Recent paper comments and replies that mention you in projects you can access.</p>
    {state.failed ? <div role="alert" className="rounded-lg border border-border bg-card p-4 text-sm">
      Couldn’t load mentions. <button type="button" className="min-h-11 rounded-md px-2 font-semibold text-primary underline focus-visible:outline-2 focus-visible:outline-ring" onClick={() => setAttempt(value => value + 1)}>Retry</button>
    </div> : !state.mentions ? <p role="status" className="text-sm">Loading mentions…</p> :
      !state.mentions.length ? <p className="rounded-xl border border-border bg-card p-4 text-sm">No recent mentions.</p> :
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {state.mentions.map(mention => <li key={`${mention.projectId}:${mention.sectionId}:${mention.id}`}>
            <Link to={`/project/${mention.projectId}/paper/${encodeURIComponent(mention.sectionId)}?comment=${encodeURIComponent(mention.threadId)}`}
              className="block rounded-md p-4 hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
              <p className="wrap-anywhere text-sm font-semibold">{mention.author} · {mention.title}</p>
              <p className="mt-1 wrap-anywhere text-sm text-muted-foreground">{mention.text}</p>
              {mention.timestamp && <time className="mt-1 block text-sm text-muted-foreground" dateTime={mention.timestamp}>{new Date(mention.timestamp).toLocaleString()}</time>}
            </Link>
          </li>)}
        </ul>}
  </main>;
}
