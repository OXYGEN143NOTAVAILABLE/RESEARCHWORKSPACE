import { useState, useEffect } from 'react';

// Load Plus Jakarta Sans before first render — avoids CSS @import ordering issues
(function loadFont() {
  if (document.querySelector('link[data-font="plus-jakarta-sans"]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.setAttribute('data-font', 'plus-jakarta-sans');
  link.href = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,400;1,500&display=swap';
  document.head.appendChild(link);
}());

import { userId } from '../lib/userState';
import { tasksByProject, Task } from '../data/tasks';
import { resourcesByProject, Resource } from '../data/resources';
import { inboxByProject, InboxItem } from '../data/inbox';
import { paperByProject, PaperSection } from '../data/paper';
import { libraryItems as seedLibraryItems, LibraryItem, defaultCategories, LibraryCategory } from '../data/library';

// ── Supabase KV persistence ───────────────────────────────────────────────────
const _BASE = 'https://btwakgxtgvaxcfuxefrf.supabase.co/functions/v1/server/make-server-a01f8da9';
const _KEY  = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ0d2FrZ3h0Z3ZheGNmdXhlZnJmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkyNzA1NzUsImV4cCI6MjEwNDg0NjU3NX0.yFueZsBxfqh62Re6pZJrTRdvqr-Tds95vctycbr9Qig';
const _HDR  = { Authorization: `Bearer ${_KEY}`, 'Content-Type': 'application/json' };

async function kvGet(key: string): Promise<any> {
  try {
    const res = await fetch(`${_BASE}/kv/${encodeURIComponent(key)}`, { headers: _HDR });
    if (!res.ok) return undefined;
    const json = await res.json();
    return json?.value ?? undefined;
  } catch { return undefined; }
}

function kvSet(key: string, value: any): void {
  fetch(`${_BASE}/kv/${encodeURIComponent(key)}`, {
    method: 'PUT',
    headers: _HDR,
    body: JSON.stringify({ value }),
  }).catch(() => {});
}

// ── Project store (per-project arrays) ────────────────────────────────────────
function makeProjectStore<T>(seed: Record<number, T[]>, storeKey: string) {
  const _store: Record<number, T[]> = Object.fromEntries(
    Object.entries(seed).map(([k, v]) => [Number(k), [...v]])
  );
  const _listeners = new Map<number, Set<(v: T[]) => void>>();
  const _loaded = new Set<number>();

  const get = (id: number): T[] => _store[id] ?? [];

  const set = (id: number, updater: T[] | ((prev: T[]) => T[])): void => {
    const prev = _store[id] ?? [];
    _store[id] = typeof updater === 'function' ? updater(prev) : updater;
    _listeners.get(id)?.forEach(fn => fn(_store[id]));
    kvSet(`${storeKey}:${id}`, _store[id]);
  };

  const use = (id: number): [T[], (updater: T[] | ((prev: T[]) => T[])) => void] => {
    const [val, setVal] = useState<T[]>(() => get(id));
    useEffect(() => {
      setVal(get(id));
      if (!_listeners.has(id)) _listeners.set(id, new Set());
      const bucket = _listeners.get(id)!;
      bucket.add(setVal as (v: T[]) => void);

      // Hydrate from server once per project id
      if (!_loaded.has(id)) {
        _loaded.add(id);
        kvGet(`${storeKey}:${id}`).then(serverData => {
          if (serverData != null) {
            _store[id] = serverData;
            _listeners.get(id)?.forEach(fn => fn(_store[id]));
          }
        });
      }

      return () => { bucket.delete(setVal as (v: T[]) => void); };
    }, [id]);
    return [val, (updater) => set(id, updater)];
  };

  return { get, set, use };
}

// ── Global store (single shared value) ────────────────────────────────────────
function makeGlobalStore<T>(seed: T, storeKey: string) {
  let _value: T = seed;
  const _listeners = new Set<(v: T) => void>();
  let _loaded = false;

  const get = (): T => _value;

  const set = (updater: T | ((prev: T) => T)): void => {
    _value = typeof updater === 'function' ? (updater as (prev: T) => T)(_value) : updater;
    _listeners.forEach(fn => fn(_value));
    kvSet(storeKey, _value);
  };

  const use = (): [T, (updater: T | ((prev: T) => T)) => void] => {
    const [val, setVal] = useState<T>(() => get());
    useEffect(() => {
      setVal(get());
      _listeners.add(setVal as (v: T) => void);

      if (!_loaded) {
        _loaded = true;
        kvGet(storeKey).then(serverData => {
          if (serverData != null) {
            _value = serverData;
            _listeners.forEach(fn => fn(_value));
          }
        });
      }

      return () => { _listeners.delete(setVal as (v: T) => void); };
    }, []);
    return [val, set];
  };

  return { get, set, use };
}

const _tasksStore      = makeProjectStore<Task>(tasksByProject, `${userId}:tasks`);
const _resourcesStore  = makeProjectStore<Resource>(resourcesByProject, `${userId}:resources`);
const _inboxStore      = makeProjectStore<InboxItem>(inboxByProject, `${userId}:inbox`);
const _paperStore      = makeProjectStore<PaperSection>(paperByProject, `${userId}:paper`);
const _libraryStore    = makeGlobalStore<LibraryItem[]>([...seedLibraryItems], `${userId}:library:items`);
const _categoriesStore = makeGlobalStore<LibraryCategory[]>([...defaultCategories], `${userId}:library:categories`);

export const useTasks             = (projectId: number) => _tasksStore.use(projectId);
export const useResources         = (projectId: number) => _resourcesStore.use(projectId);
export const useInboxItems        = (projectId: number) => _inboxStore.use(projectId);
export const usePaperSections     = (projectId: number) => _paperStore.use(projectId);
export const useLibraryItems      = () => _libraryStore.use();
export const useLibraryCategories = () => _categoriesStore.use();

// ── Dark mode ─────────────────────────────────────────────────────────────────
let _dark: boolean = (() => {
  try { return localStorage.getItem('darkMode') === 'true'; } catch { return false; }
})();
const _darkListeners = new Set<(v: boolean) => void>();

function applyDark(enabled: boolean) {
  if (enabled) document.documentElement.classList.add('dark');
  else document.documentElement.classList.remove('dark');
}

export function setDarkMode(enabled: boolean) {
  _dark = enabled;
  try { localStorage.setItem('darkMode', String(enabled)); } catch {}
  applyDark(enabled);
  _darkListeners.forEach(fn => fn(enabled));
}

export function useDarkMode(): [boolean, (v: boolean) => void] {
  const [dark, setDark] = useState(() => _dark);
  useEffect(() => {
    applyDark(_dark);
    _darkListeners.add(setDark);
    return () => { _darkListeners.delete(setDark); };
  }, []);
  return [dark, setDarkMode];
}
