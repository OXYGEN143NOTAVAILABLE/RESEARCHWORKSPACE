import { useEffect, useState } from 'react';
import { getActivity, subscribeToActivity, type ActivityEntry } from '../utils/api';

export function useProjectActivity(projectId: number, enabled: boolean) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ projectId: number; status: 'ready' | 'error'; entries: ActivityEntry[] }>();

  useEffect(() => {
    if (!enabled) return;
    let request: AbortController | undefined;
    function load() {
      request?.abort();
      request = new AbortController();
      const { signal } = request;
      setResult(undefined);
      void getActivity(projectId, signal).then(entries => {
        if (!signal.aborted) setResult({ projectId, status: 'ready', entries });
      }).catch(() => {
        if (!signal.aborted) setResult({ projectId, status: 'error', entries: [] });
      });
    }
    const unsubscribe = subscribeToActivity(projectId, load);
    load();
    return () => { request?.abort(); unsubscribe(); };
  }, [projectId, enabled, revision]);

  const current = result?.projectId === projectId ? result : undefined;
  return { entries: current?.entries ?? [], status: current?.status ?? 'loading', retry: () => setRevision(value => value + 1) } as const;
}
