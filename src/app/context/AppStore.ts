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

import { Task } from '../data/tasks';
import { Resource } from '../data/resources';
import { InboxItem } from '../data/inbox';
import { SECTION_TITLES, PaperSection } from '../data/paper';
import { LibraryItem, defaultCategories, LibraryCategory } from '../data/library';
import { useWorkspaceRecord } from './useWorkspaceRecord';
import type { CommentThread } from '../data/comments';

const defaultPaperSections: PaperSection[] = SECTION_TITLES.map((title, index) => ({
  id: `section-${index}`, title, versions: [],
}));

export const useTasks = (id: number) => useWorkspaceRecord<Task[]>(id ? `tasks:${id}` : null, []);
export const useResources = (id: number) => useWorkspaceRecord<Resource[]>(id ? `resources:${id}` : null, []);
export const useInboxItems = (id: number) => useWorkspaceRecord<InboxItem[]>(`inbox:${id}`, []);
export const usePaperSections = (id: number) => useWorkspaceRecord<PaperSection[]>(id ? `paper:${id}` : null, defaultPaperSections);
export const useLibraryItems = () => useWorkspaceRecord<LibraryItem[]>('library:items', []);
export const useLibraryCategories = () => useWorkspaceRecord<LibraryCategory[]>('library:categories', defaultCategories);
export const usePaperComments = (id: string | number) => useWorkspaceRecord<Record<string, CommentThread[]>>(id ? `comments:${id}` : null, {});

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
