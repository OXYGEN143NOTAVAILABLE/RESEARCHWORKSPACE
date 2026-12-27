import { FolderOpen, RotateCw } from 'lucide-react';

export function ProjectLoadState({ loading, onRetry }: { loading: boolean; onRetry: () => void }) {
  return (
    <section role={loading ? 'status' : undefined} aria-label="Project loading status" className="flex flex-wrap items-start gap-4 rounded-xl border border-border bg-card p-5 sm:p-6">
      <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
        <FolderOpen className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 basis-44">
        <h2 className="text-base font-semibold text-foreground">{loading ? 'Loading projects…' : 'Couldn’t load projects'}</h2>
        {!loading && <p className="mt-1 text-sm leading-6 text-muted-foreground">Your project list is unavailable right now. Retry to reconnect.</p>}
      </div>
      {!loading && <button type="button" onClick={onRetry} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-input px-4 text-sm font-semibold text-foreground hover:bg-muted">
        <RotateCw className="size-4" aria-hidden="true" /> Retry
      </button>}
    </section>
  );
}
