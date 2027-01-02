import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { LayoutGrid, FolderOpen, Library, LogOut, X, ChevronsUpDown, ListChecks, BookOpen, AtSign, Cloud } from 'lucide-react';
import { signOut } from '../utils/api';
import { useCurrentUser } from '../context/CurrentUser';
import { WorkspaceMark } from './WorkspaceIdentity';

const NAV_GROUPS = [
  { label: 'Workspace', links: [
    { label: 'Overview', path: '/', icon: LayoutGrid },
    { label: 'Projects', path: '/projects', icon: FolderOpen },
    { label: 'Mentions', path: '/mentions', icon: AtSign },
    { label: 'Personal Library', path: '/library', icon: Library },
  ] },
  { label: 'Community', links: [
    { label: 'Research Commons', path: '/commons', icon: BookOpen },
  ] },
  { label: 'Tools', links: [
    { label: 'Google Workspace', path: '/google', icon: Cloud },
    { label: 'Reference Checker', path: '/reference-checker', icon: ListChecks },
  ] },
] as const;

function matchesArea(pathname: string, path: string) {
  return pathname === path || (path !== '/' && pathname.startsWith(`${path}/`)) ||
    (path === '/projects' && pathname.startsWith('/project/'));
}

export function workspaceAreaLabel(pathname: string) {
  return NAV_GROUPS.flatMap(group => [...group.links]).find(link => matchesArea(pathname, link.path))?.label ?? 'Overview';
}

interface SidebarProps {
  onClose?: () => void;
  onProfile: () => void;
  appearanceSettings: ReactNode;
}

export function Sidebar({ onClose, onProfile, appearanceSettings }: SidebarProps) {
  const { pathname } = useLocation();
  const currentUser = useCurrentUser();

  return (
      <div className="flex h-full min-h-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
        <div className="flex items-center gap-1 px-4 pb-6 pt-5">
          <Link to="/" onClick={onClose} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-sidebar-ring">
            <WorkspaceMark light />
            <span className="text-sm font-semibold leading-tight tracking-tight">Research<br />Workspace</span>
          </Link>
          {onClose && <button onClick={onClose} aria-label="Close workspace navigation" className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-sidebar-accent focus-visible:outline-2 focus-visible:outline-sidebar-ring"><X className="size-4" /></button>}
        </div>

        <nav aria-label="Primary navigation" className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 pb-3">
          {NAV_GROUPS.map(group => (
            <div key={group.label}>
              <h2 className="px-3 pb-2 text-sm font-medium text-muted-foreground">{group.label}</h2>
              <ul aria-label={group.label} className="space-y-1">
                {group.links.map(({ label, path, icon: Icon }) => {
                  const active = matchesArea(pathname, path);
                  return (
                    <li key={path}>
                      <Link
                        to={path} onClick={onClose} aria-current={active ? 'page' : undefined}
                        className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-sidebar-ring ${
                          active ? 'bg-sidebar-primary font-semibold text-sidebar-primary-foreground' : 'hover:bg-sidebar-accent'
                        }`}
                      >
                        <Icon className="size-4 shrink-0" aria-hidden="true" />
                        {label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="shrink-0 space-y-1 border-t border-sidebar-border p-3">
          <button
            data-profile-trigger
            onClick={onProfile}
            className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-sidebar-accent focus-visible:outline-2 focus-visible:outline-sidebar-ring"
          >
            <div className="grid size-8 shrink-0 place-items-center rounded-full bg-sidebar-primary text-sm font-semibold text-sidebar-primary-foreground" aria-hidden="true">
              {currentUser.initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-medium leading-snug">{currentUser.name}</p>
              <p className="text-xs text-muted-foreground">Profile</p>
            </div>
            <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
          </button>
          {appearanceSettings}
          <button
            onClick={signOut}
            className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm hover:bg-sidebar-accent focus-visible:outline-2 focus-visible:outline-sidebar-ring"
          >
            <LogOut className="w-4 h-4 flex-none" />
            Sign out
          </button>
        </div>
      </div>
  );
}
