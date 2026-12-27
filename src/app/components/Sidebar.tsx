import { Link, useLocation } from 'react-router';
import { LayoutGrid, FolderOpen, Library, LogOut, X, ChevronsUpDown, ListChecks, BookOpen } from 'lucide-react';
import { signOut } from '../utils/api';
import { useCurrentUser } from '../context/CurrentUser';
import { WorkspaceMark } from './WorkspaceIdentity';

const NAV = [
  { label: 'Overview', path: '/',         icon: LayoutGrid },
  { label: 'Projects', path: '/projects', icon: FolderOpen },
  { label: 'Library',  path: '/library',  icon: Library },
  { label: 'Research Commons', path: '/commons', icon: BookOpen },
  { label: 'Reference Checker', path: '/reference-checker', icon: ListChecks },
] as const;

interface SidebarProps {
  onClose?: () => void;
  onProfile: () => void;
}

export function Sidebar({ onClose, onProfile }: SidebarProps) {
  const { pathname } = useLocation();
  const currentUser = useCurrentUser();

  const isActive = (path: string) =>
    path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`) || (path === '/projects' && pathname.startsWith('/project/'));

  return (
      <div className="flex h-full min-h-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
        <div className="flex items-center gap-1 px-4 pb-6 pt-5">
          <Link to="/" onClick={onClose} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-sidebar-ring">
            <WorkspaceMark light />
            <span className="text-sm font-semibold leading-tight tracking-tight">Research<br />Workspace</span>
          </Link>
          {onClose && <button onClick={onClose} aria-label="Close workspace navigation" className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-sidebar-accent focus-visible:outline-2 focus-visible:outline-sidebar-ring"><X className="size-4" /></button>}
        </div>

        <nav aria-label="Primary navigation" className="flex-1 space-y-1 overflow-y-auto px-3">
          <p className="px-3 pb-2 text-sm font-medium text-muted-foreground">Workspace</p>
          {NAV.map(({ label, path, icon: Icon }) => (
            <Link
              key={path}
              to={path} onClick={onClose} aria-current={isActive(path) ? 'page' : undefined}
              className={`relative flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-sidebar-ring ${
                isActive(path)
                  ? 'bg-sidebar-primary font-semibold text-sidebar-primary-foreground'
                  : 'hover:bg-sidebar-accent'
              }`}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>

        <div className="shrink-0 space-y-1 border-t border-sidebar-border p-3">
          <button
            onClick={onProfile}
            className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-sidebar-accent focus-visible:outline-2 focus-visible:outline-sidebar-ring"
          >
            <div className="grid size-8 shrink-0 place-items-center rounded-full bg-sidebar-primary text-sm font-semibold text-sidebar-primary-foreground" aria-hidden="true">
              {currentUser.initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{currentUser.name}</p>
              <p className="text-sm text-muted-foreground">Profile</p>
            </div>
            <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
          </button>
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
