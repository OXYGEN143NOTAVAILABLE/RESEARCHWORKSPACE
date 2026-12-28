import React, { useState, useEffect } from 'react';
import { Outlet, useLocation, useMatch, useNavigate } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { Toaster } from './ui/sonner';
import { Sidebar, workspaceAreaLabel } from './Sidebar';
import { Menu, PanelLeft } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { ProjectsProvider } from '../context/ProjectsContext';
import { useAuth } from '../context/AuthContext';
import { ProfileModal } from './ProfileModal';
import { AppearanceSettings, useAppearance } from './AppearanceSettings';
import { isDemoWorkspace } from '../features/demo/mode';

export function RootLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopSidebar, setDesktopSidebar] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);
  const appearance = useAppearance();
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  const isReading = !!useMatch('/project/:id/paper/:sectionId');
  const activeArea = workspaceAreaLabel(pathname);
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      navigate('/login', { replace: true });
    }
  }, [loading, user, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-gray-500">Loading…</p>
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
          {isDemoWorkspace && <>
            <span className="shrink-0 rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-accent-foreground">Demo</span>
            <a href="/" className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 text-sm font-semibold hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">Exit demo</a>
          </>}
          {!desktopSidebar && <div className="hidden lg:block"><AppearanceSettings {...appearance} /></div>}
        </header>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content className="fixed inset-y-0 left-0 z-50 w-72 max-w-[calc(100%-2rem)]">
            <Dialog.Title className="sr-only">Workspace navigation</Dialog.Title>
            <Dialog.Description className="sr-only">Browse workspace, community, and tool links, or open settings.</Dialog.Description>
            <Sidebar
              onClose={() => setSidebarOpen(false)}
              onProfile={() => { setSidebarOpen(false); setProfileOpen(true); }}
              appearanceSettings={<AppearanceSettings {...appearance} placement="sidebar" />}
            />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>}
      <ProjectsProvider>
        <div id="workspace-content" tabIndex={-1} className={`min-h-screen min-w-0 ${isReading ? '' : desktopSidebar ? 'pt-14 lg:pl-60' : 'pt-14'}`}>
          {isDemoWorkspace && !isReading && <p className="border-b border-border bg-accent px-4 py-2 text-sm text-accent-foreground sm:px-8">Fictional sample projects. Project edits and uploads reset on refresh and never enter your account.</p>}
          <Outlet />
        </div>
      </ProjectsProvider>

      <ProfileModal isOpen={profileOpen} onClose={() => setProfileOpen(false)} />
      <Toaster position="bottom-right" richColors closeButton />
    </div>
    </MotionConfig>
  );
}
