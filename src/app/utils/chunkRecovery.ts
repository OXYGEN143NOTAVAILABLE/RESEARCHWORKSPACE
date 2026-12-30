import type { ComponentType } from 'react';

const CHUNK_RELOAD_KEY = 'rw:chunk-reload-at';
const CHUNK_RELOAD_COOLDOWN_MS = 15_000;
const CHUNK_ERROR_PATTERN =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS|ChunkLoadError/i;

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  if (typeof error === 'string') return CHUNK_ERROR_PATTERN.test(error);
  if (error instanceof Error) {
    return CHUNK_ERROR_PATTERN.test(error.name) || CHUNK_ERROR_PATTERN.test(error.message);
  }
  if (typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return CHUNK_ERROR_PATTERN.test(error.message);
  }
  return false;
}

export function tryReloadOnceForChunkError(
  storage?: Pick<Storage, 'getItem' | 'setItem'>,
  reload?: () => void,
  now = Date.now(),
): boolean {
  if (!reload) return false;

  try {
    const rawLast = storage?.getItem(CHUNK_RELOAD_KEY);
    const lastAttempt = rawLast ? Number(rawLast) : NaN;
    if (Number.isFinite(lastAttempt) && now - lastAttempt < CHUNK_RELOAD_COOLDOWN_MS) {
      return false;
    }
    storage?.setItem(CHUNK_RELOAD_KEY, String(now));
  } catch {
    // Proceed cleanly even when sessionStorage is unavailable.
  }

  reload();
  return true;
}

export function lazyRoute<M, C extends ComponentType<any>>(
  load: () => Promise<M>,
  pick: (mod: M) => C,
): () => Promise<{ Component: C }> {
  return async () => {
    try {
      const mod = await load();
      return { Component: pick(mod) };
    } catch (error) {
      if (
        isChunkLoadError(error) &&
        typeof window !== 'undefined' &&
        tryReloadOnceForChunkError(window.sessionStorage, () => window.location.reload())
      ) {
        return new Promise<{ Component: C }>(() => {});
      }
      throw error;
    }
  };
}

let preloadRecoveryInstalled = false;

export function installVitePreloadRecovery(): void {
  if (preloadRecoveryInstalled || typeof window === 'undefined') return;
  preloadRecoveryInstalled = true;
  window.addEventListener('vite:preloadError', (event) => {
    if (tryReloadOnceForChunkError(window.sessionStorage, () => window.location.reload())) {
      event.preventDefault();
    }
  });
}
