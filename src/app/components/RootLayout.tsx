import React, { useState, useEffect, useRef } from 'react';
import { Link, Outlet, useLocation, useMatch, useNavigate } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { Toaster } from './ui/sonner';
import { Sidebar, workspaceAreaLabel } from './Sidebar';
import { AtSign, Menu, PanelLeft } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { ProjectsProvider } from '../context/ProjectsContext';
import { GoogleWorkspaceProvider } from '../context/GoogleWorkspaceContext';
import { useAuth } from '../context/AuthContext';
import { ProfileModal } from './ProfileModal';
import { AppearanceSettings, useAppearance } from './AppearanceSettings';

export function RootLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopSidebar, setDesktopSidebar] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileAfterDrawer = useRef(false);
  const appearance = useAppearance();
  const { user, loading } = useAuth();
  const { pathname, hash } = useLocation();
  const isReading = !!useMatch('/project/:id/paper/:sectionId');
  const activeArea = workspaceAreaLabel(pathname);
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      const next = pathname === '/join-project' && /^#[0-9a-f-]{36}$/i.test(hash) ? `?next=${encodeURIComponent(pathname + hash)}` : '';
      navigate(`/login${next}`, { replace: true });
    }
  }, [loading, user, navigate, pathname, hash]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">Loading…</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen bg-background">
      <a href="#workspace-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-60 focus:rounded-md focus:bg-card focus:p-3 focus:text-foreground">Skip to workspace content</a>
      {!isReading && desktopSidebar && <aside id="desktop-workspace-sidebar" className="fixed inset-y-0 left-0 z-40 hidden w-60 lg:block" aria-label="Workspace sidebar">
        <Sidebar onProfile={() => setProfileOpen(true)} appearanceSettings={<AppearanceSettings {...appearance} placement="sidebar" />} />
      </aside>}
      {!isReading && <Dialog.Root open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <header className={`fixed inset-x-0 top-0 z-40 flex h-14 items-center gap-3 border-b border-border bg-card px-3 sm:px-6 ${desktopSidebar ? 'lg:left-60' : ''}`}>
          <Dialog.Trigger asChild>
            <button className="grid size-11 shrink-0 place-items-center rounded-lg text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring lg:hidden" aria-label="Open workspace navigation"><Menu className="size-5" /></button>
          </Dialog.Trigger>
          <button type="button" onClick={() => setDesktopSidebar(shown => !shown)} aria-expanded={desktopSidebar} aria-controls={desktopSidebar ? 'desktop-workspace-sidebar' : undefined} aria-label={desktopSidebar ? 'Hide workspace sidebar' : 'Show workspace sidebar'} title={desktopSidebar ? 'Hide sidebar' : 'Show sidebar'} className="hidden size-11 shrink-0 place-items-center rounded-lg text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring lg:grid">
            <PanelLeft className="size-5" />
          </button>
          <span className="mr-auto truncate text-sm font-semibold text-foreground">{activeArea}</span>
          <Link
            to="/mentions"
            aria-label="Mentions"
            aria-current={pathname === '/mentions' ? 'page' : undefined}
            title="Mentions"
            className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-md px-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring ${desktopSidebar ? 'lg:hidden ' : ''}${
              pathname === '/mentions' ? 'bg-accent text-accent-foreground' : 'text-foreground hover:bg-muted'
            }`}
          >
            <AtSign className="size-4" aria-hidden="true" /><span className="hidden sm:inline">Mentions</span>
          </Link>
          {!desktopSidebar && <div className="hidden lg:block"><AppearanceSettings {...appearance} /></div>}
        </header>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content className="fixed inset-y-0 left-0 z-50 w-72 max-w-[calc(100%-2rem)]" onCloseAutoFocus={event => {
            if (!profileAfterDrawer.current) return;
            event.preventDefault();
            profileAfterDrawer.current = false;
            setProfileOpen(true);
          }}>
            <Dialog.Title className="sr-only">Workspace navigation</Dialog.Title>
            <Dialog.Description className="sr-only">Browse workspace, community, and tool links, or open settings.</Dialog.Description>
            <Sidebar
              onClose={() => setSidebarOpen(false)}
              onProfile={() => { profileAfterDrawer.current = true; setSidebarOpen(false); }}
              appearanceSettings={<AppearanceSettings {...appearance} placement="sidebar" />}
            />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>}
      <GoogleWorkspaceProvider>
        <ProjectsProvider>
          <div id="workspace-content" tabIndex={-1} className={`min-h-screen min-w-0 ${isReading ? '' : desktopSidebar ? 'pt-14 lg:pl-60' : 'pt-14'}`}>
            <Outlet />
          </div>
        </ProjectsProvider>
      </GoogleWorkspaceProvider>

      <ProfileModal isOpen={profileOpen} onClose={() => setProfileOpen(false)} />
      <Toaster position="bottom-right" richColors closeButton />
    </div>
    </MotionConfig>
  );
}
