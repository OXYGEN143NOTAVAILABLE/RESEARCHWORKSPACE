import { useState, useEffect } from 'react';

// Load editorial typography before first render — avoids CSS @import ordering issues
(function loadFont() {
  if (document.querySelector('link[data-font="workspace-typography"]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.setAttribute('data-font', 'workspace-typography');
  link.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&display=swap';
  document.head.appendChild(link);
}());

import { Task } from '../data/tasks';
import { Resource } from '../data/resources';
import { InboxItem } from '../data/inbox';
import { SECTION_TITLES, PaperSection } from '../data/paper';
import { LibraryItem, defaultCategories, LibraryCategory } from '../data/library';
import { useWorkspaceRecord } from './useWorkspaceRecord';
import type { CommentThread } from '../data/comments';
import type { TrashItem } from '../utils/workspaceTrash';

const defaultPaperSections: PaperSection[] = SECTION_TITLES.map((title, index) => ({
  id: `section-${index}`, title, versions: [],
}));

export const useTasks = (id: number) => useWorkspaceRecord<Task[]>(id ? `tasks:${id}` : null, []);
export const useResources = (id: number) => useWorkspaceRecord<Resource[]>(id ? `resources:${id}` : null, []);
export const useInboxItems = (id: number) => useWorkspaceRecord<InboxItem[]>(`inbox:${id}`, []);
export const usePaperSections = (id: number) => useWorkspaceRecord<PaperSection[]>(id ? `paper:${id}` : null, defaultPaperSections);
export const useProjectTrash = (id: number) => useWorkspaceRecord<TrashItem[]>(id ? `trash:${id}` : null, []);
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
