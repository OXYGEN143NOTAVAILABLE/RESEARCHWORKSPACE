import React from 'react';
import { isRouteErrorResponse, useRouteError } from 'react-router';
import { AlertCircle, RotateCw } from 'lucide-react';
import { isChunkLoadError } from '../utils/chunkRecovery';

export function RouteErrorBoundary() {
  const error = useRouteError();
  const isStaleChunk = isChunkLoadError(error);
  const isHttpError = isRouteErrorResponse(error);

  const heading = isStaleChunk
    ? 'Workspace updated'
    : isHttpError
      ? `Error ${error.status}`
      : 'Something went wrong';

  const description = isStaleChunk
    ? 'A newer version of Research Workspace is ready. Reload the page to load the latest files.'
    : isHttpError && error.statusText
      ? error.statusText
      : 'This page couldn’t be loaded right now. Try reloading or return to Overview.';

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-12 text-foreground">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 sm:p-8">
        <div className="mb-4 flex size-10 items-center justify-center rounded-lg bg-muted text-foreground">
          <AlertCircle className="size-5" aria-hidden="true" />
        </div>
        <h1 className="font-serif text-2xl font-semibold tracking-tight text-foreground">
          {heading}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <RotateCw className="size-4" aria-hidden="true" />
            Reload page
          </button>
          {!isStaleChunk && (
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-input bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Go to Overview
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
