import React, { useState, useEffect } from 'react';
import { Outlet, useLocation, useMatch, useNavigate } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { Toaster } from './ui/sonner';
import { Sidebar } from './Sidebar';
import { Menu, PanelLeft } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { ProjectsProvider } from '../context/ProjectsContext';
import { useAuth } from '../context/AuthContext';
import { ProfileModal } from './ProfileModal';

export function RootLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopSidebar, setDesktopSidebar] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  const isReading = !!useMatch('/project/:id/paper/:sectionId');
  const activeArea = pathname.startsWith('/project') ? 'Projects' : pathname.startsWith('/library') ? 'Library' : 'Overview';
  const navigate = useNavigate();

  useEffect(() => {
    const appearance = window.matchMedia('(prefers-color-scheme: dark)');
    const sync = () => document.documentElement.classList.toggle('dark', appearance.matches);
    sync();
    appearance.addEventListener('change', sync);
    return () => {
      appearance.removeEventListener('change', sync);
      document.documentElement.classList.remove('dark');
    };
  }, []);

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
      <a href="#workspace-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-60 focus:rounded-md focus:bg-white focus:p-3 focus:text-[#17372f]">Skip to workspace content</a>
      {!isReading && desktopSidebar && <aside id="desktop-workspace-sidebar" className="fixed inset-y-0 left-0 z-40 hidden w-60 lg:block" aria-label="Workspace sidebar">
        <Sidebar onProfile={() => setProfileOpen(true)} />
      </aside>}
      {!isReading && <Dialog.Root open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <header className={`fixed inset-x-0 top-0 z-40 flex h-14 items-center gap-3 border-b border-border bg-card px-3 sm:px-6 ${desktopSidebar ? 'lg:left-60' : ''}`}>
          <Dialog.Trigger asChild>
            <button className="grid size-11 shrink-0 place-items-center rounded-lg text-[#31534a] hover:bg-[#e8ede4] focus-visible:outline-2 focus-visible:outline-[#4e7b66] dark:text-[#d5e3d9] dark:hover:bg-[#33433a] lg:hidden" aria-label="Open workspace navigation"><Menu className="size-5" /></button>
          </Dialog.Trigger>
          <button type="button" onClick={() => setDesktopSidebar(shown => !shown)} aria-expanded={desktopSidebar} aria-controls={desktopSidebar ? 'desktop-workspace-sidebar' : undefined} aria-label={desktopSidebar ? 'Hide workspace sidebar' : 'Show workspace sidebar'} title={desktopSidebar ? 'Hide sidebar' : 'Show sidebar'} className="hidden size-11 shrink-0 place-items-center rounded-lg text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring lg:grid">
            <PanelLeft className="size-5" />
          </button>
          <span className="mr-auto truncate text-sm font-semibold text-foreground">{activeArea}</span>
        </header>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-[#101f19]/60" />
          <Dialog.Content className="fixed inset-y-0 left-0 z-50 w-72 max-w-[calc(100%-2rem)]">
            <Dialog.Title className="sr-only">Workspace navigation</Dialog.Title>
            <Dialog.Description className="sr-only">Go to the overview, projects, or library.</Dialog.Description>
            <Sidebar onClose={() => setSidebarOpen(false)} onProfile={() => { setSidebarOpen(false); setProfileOpen(true); }} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>}
      <ProjectsProvider>
        <div id="workspace-content" tabIndex={-1} className={`min-h-screen min-w-0 ${isReading ? '' : desktopSidebar ? 'pt-14 lg:pl-60' : 'pt-14'}`}>
          <Outlet />
        </div>
      </ProjectsProvider>

      <ProfileModal isOpen={profileOpen} onClose={() => setProfileOpen(false)} />
      <Toaster position="bottom-right" richColors closeButton />
    </div>
    </MotionConfig>
  );
}
