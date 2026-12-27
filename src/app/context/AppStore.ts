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
import { tasksByProject, Task } from '../data/tasks';
import { resourcesByProject, Resource } from '../data/resources';
import { inboxByProject, InboxItem } from '../data/inbox';
import { paperByProject, PaperSection } from '../data/paper';
import { libraryItems as seedLibraryItems, LibraryItem, defaultCategories, LibraryCategory } from '../data/library';

function makeProjectStore<T>(seed: Record<number, T[]>) {
  const _store: Record<number, T[]> = Object.fromEntries(
    Object.entries(seed).map(([k, v]) => [Number(k), [...v]])
  );
  const _listeners = new Map<number, Set<(v: T[]) => void>>();

  const get = (id: number): T[] => _store[id] ?? [];

  const set = (id: number, updater: T[] | ((prev: T[]) => T[])): void => {
    const prev = _store[id] ?? [];
    _store[id] = typeof updater === 'function' ? updater(prev) : updater;
    _listeners.get(id)?.forEach(fn => fn(_store[id]));
  };

  const use = (id: number): [T[], (updater: T[] | ((prev: T[]) => T[])) => void] => {
    const [val, setVal] = useState<T[]>(() => get(id));
    useEffect(() => {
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

function makeGlobalStore<T>(seed: T) {
  let _value: T = seed;
  const _listeners = new Set<(v: T) => void>();

  const get = (): T => _value;

  const set = (updater: T | ((prev: T) => T)): void => {
    _value = typeof updater === 'function' ? (updater as (prev: T) => T)(_value) : updater;
    _listeners.forEach(fn => fn(_value));
  };

  const use = (): [T, (updater: T | ((prev: T) => T)) => void] => {
    const [val, setVal] = useState<T>(() => get());
    useEffect(() => {
      setVal(get());
      _listeners.add(setVal as (v: T) => void);
      return () => { _listeners.delete(setVal as (v: T) => void); };
    }, []);
    return [val, set];
  };

  return { get, set, use };
}

const _tasksStore      = makeProjectStore<Task>(tasksByProject);
const _resourcesStore  = makeProjectStore<Resource>(resourcesByProject);
const _inboxStore      = makeProjectStore<InboxItem>(inboxByProject);
const _paperStore      = makeProjectStore<PaperSection>(paperByProject);
const _libraryStore    = makeGlobalStore<LibraryItem[]>([...seedLibraryItems]);
const _categoriesStore = makeGlobalStore<LibraryCategory[]>([...defaultCategories]);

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
