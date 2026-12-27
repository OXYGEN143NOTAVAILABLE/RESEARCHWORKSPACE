import { useState, useEffect } from 'react';

// Load Plus Jakarta Sans — avoids CSS @import ordering issues
(function loadFont() {
  if (document.querySelector('link[data-font="plus-jakarta-sans"]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.setAttribute('data-font', 'plus-jakarta-sans');
  link.href = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,400;1,500&display=swap';
  document.head.appendChild(link);
}());

// Load Lora serif for academic paper rendering
(function loadSerifFont() {
  if (document.querySelector('link[data-font="lora"]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.setAttribute('data-font', 'lora');
  link.href = 'https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500&display=swap';
  document.head.appendChild(link);
}());

import { tasksByProject, Task } from '../data/tasks';
import { resourcesByProject, Resource } from '../data/resources';
import { inboxByProject, InboxItem } from '../data/inbox';
import { paperByProject, PaperSection } from '../data/paper';
import { libraryItems as seedLibraryItems, LibraryItem, defaultCategories, LibraryCategory } from '../data/library';

// ── Supabase API ─────────────────────────────────────────────────────────────

const _API_BASE = 'https://btwakgxtgvaxcfuxefrf.supabase.co/functions/v1/make-server-a01f8da9';
const _API_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ0d2FrZ3h0Z3ZheGNmdXhlZnJmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkyNzA1NzUsImV4cCI6MjEwNDg0NjU3NX0.yFueZsBxfqh62Re6pZJrTRdvqr-Tds95vctycbr9Qig';
const _API_HEADERS = { 'Content-Type': 'application/json', 'Authorization': `Bearer ${_API_KEY}` };

async function apiLoad<T>(key: string): Promise<T | null> {
  try {
    const res = await fetch(`${_API_BASE}/data/${encodeURIComponent(key)}`, { headers: _API_HEADERS });
    if (!res.ok) return null;
    const json = await res.json();
    return (json.value ?? null) as T | null;
  } catch { return null; }
}

async function apiSave(key: string, value: unknown): Promise<void> {
  try {
    await fetch(`${_API_BASE}/data/${encodeURIComponent(key)}`, {
      method: 'PUT',
      headers: _API_HEADERS,
      body: JSON.stringify({ value }),
    });
  } catch { /* best-effort */ }
}

// ── Generic stores ────────────────────────────────────────────────────────────

function makeProjectStore<T>(seed: Record<number, T[]>, storeName: string) {
  const _store: Record<number, T[]> = Object.fromEntries(
    Object.entries(seed).map(([k, v]) => [Number(k), [...v]])
  );
  const _listeners = new Map<number, Set<(v: T[]) => void>>();
  const _loaded = new Set<number>();
  const _saveTimers = new Map<number, ReturnType<typeof setTimeout>>();

  const get = (id: number): T[] => _store[id] ?? [];

  const set = (id: number, updater: T[] | ((prev: T[]) => T[])): void => {
    const prev = _store[id] ?? [];
    _store[id] = typeof updater === 'function' ? updater(prev) : updater;
    _listeners.get(id)?.forEach(fn => fn(_store[id]));
    // Debounced save to Supabase
    clearTimeout(_saveTimers.get(id));
    _saveTimers.set(id, setTimeout(() => apiSave(`${storeName}-${id}`, _store[id]), 800));
  };

  const use = (id: number): [T[], (updater: T[] | ((prev: T[]) => T[])) => void] => {
    const [val, setVal] = useState<T[]>(() => get(id));
    useEffect(() => {
      // Load from Supabase on first access per project
      if (!_loaded.has(id)) {
        _loaded.add(id);
        apiLoad<T[]>(`${storeName}-${id}`).then(remote => {
          if (remote && remote.length > 0) {
            _store[id] = remote;
            _listeners.get(id)?.forEach(fn => fn(_store[id]));
          }
        });
      }
      setVal(get(id));
      if (!_listeners.has(id)) _listeners.set(id, new Set());
      const bucket = _listeners.get(id)!;
      bucket.add(setVal as (v: T[]) => void);
      return () => { bucket.delete(setVal as (v: T[]) => void); };
    }, [id]);
    return [val, (updater) => set(id, updater)];
  };

  return { get, set, use };
}

function makeGlobalStore<T>(seed: T, storeName: string) {
  let _value: T = seed;
  const _listeners = new Set<(v: T) => void>();
  let _loaded = false;
  let _saveTimer: ReturnType<typeof setTimeout> | undefined;

  const get = (): T => _value;

  const set = (updater: T | ((prev: T) => T)): void => {
    _value = typeof updater === 'function' ? (updater as (prev: T) => T)(_value) : updater;
    _listeners.forEach(fn => fn(_value));
    clearTimeout(_saveTimer);
    _saveTimer = setTimeout(() => apiSave(storeName, _value), 800);
  };

  const use = (): [T, (updater: T | ((prev: T) => T)) => void] => {
    const [val, setVal] = useState<T>(() => get());
    useEffect(() => {
      if (!_loaded) {
        _loaded = true;
        apiLoad<T>(storeName).then(remote => {
          if (remote !== null && (Array.isArray(remote) ? (remote as unknown[]).length > 0 : true)) {
            _value = remote;
            _listeners.forEach(fn => fn(_value));
          }
        });
      }
      setVal(get());
      _listeners.add(setVal as (v: T) => void);
      return () => { _listeners.delete(setVal as (v: T) => void); };
    }, []);
    return [val, set];
  };

  return { get, set, use };
}

const _tasksStore      = makeProjectStore<Task>(tasksByProject, 'tasks');
const _resourcesStore  = makeProjectStore<Resource>(resourcesByProject, 'resources');
const _inboxStore      = makeProjectStore<InboxItem>(inboxByProject, 'inbox');
const _paperStore      = makeProjectStore<PaperSection>(paperByProject, 'paper');
const _libraryStore    = makeGlobalStore<LibraryItem[]>([...seedLibraryItems], 'library-items');
const _categoriesStore = makeGlobalStore<LibraryCategory[]>([...defaultCategories], 'library-categories');

export const useTasks           = (projectId: number) => _tasksStore.use(projectId);
export const useResources       = (projectId: number) => _resourcesStore.use(projectId);
export const useInboxItems      = (projectId: number) => _inboxStore.use(projectId);
export const usePaperSections   = (projectId: number) => _paperStore.use(projectId);
export const useLibraryItems    = () => _libraryStore.use();
export const useLibraryCategories = () => _categoriesStore.use();

// ── Dark mode ────────────────────────────────────────────────────────────────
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
    applyDark(_dark); // apply immediately on mount (prevents flash)
    _darkListeners.add(setDark);
    return () => { _darkListeners.delete(setDark); };
  }, []);
  return [dark, setDarkMode];
}
