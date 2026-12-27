import React, { useState, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { Toaster } from './ui/sonner';
import { Sidebar } from './Sidebar';
import { Menu, Moon, Sun } from 'lucide-react';
import { ProjectsProvider } from '../context/ProjectsContext';
import { useDarkMode } from '../context/AppStore';
import { useAuth } from '../context/AuthContext';
import { ProfileModal } from './ProfileModal';

export function RootLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [dark, setDark] = useDarkMode();
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  const activeArea = pathname.startsWith('/project') ? 'Projects' : pathname.startsWith('/library') ? 'Library' : 'Overview';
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
    <div className="min-h-screen bg-[#f6f6ef] dark:bg-[#171b19]">
      <a href="#workspace-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-60 focus:rounded-md focus:bg-white focus:p-3 focus:text-[#17372f]">Skip to workspace content</a>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 lg:block" aria-label="Workspace sidebar">
        <Sidebar onProfile={() => setProfileOpen(true)} />
      </aside>
      <Dialog.Root open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center gap-3 border-b border-[#dde2d9] bg-[#fcfcf7] px-3 dark:border-[#38473e] dark:bg-[#202822] sm:px-6 lg:left-60">
          <Dialog.Trigger asChild>
            <button className="grid size-11 shrink-0 place-items-center rounded-lg text-[#31534a] hover:bg-[#e8ede4] focus-visible:outline-2 focus-visible:outline-[#4e7b66] dark:text-[#d5e3d9] dark:hover:bg-[#33433a] lg:hidden" aria-label="Open workspace navigation"><Menu className="size-5" /></button>
          </Dialog.Trigger>
          <span className="hidden text-sm text-[#4c6258] dark:text-[#b9c9bc] lg:inline">Workspace <span aria-hidden="true" className="px-2">/</span></span>
          <span className="mr-auto truncate text-sm font-semibold text-[#213d34] dark:text-[#e5eee5]">{activeArea}</span>
          <button onClick={() => setDark(!dark)} aria-pressed={dark} aria-label="Dark mode" className="grid size-11 shrink-0 place-items-center rounded-lg text-[#31534a] hover:bg-[#e8ede4] focus-visible:outline-2 focus-visible:outline-[#4e7b66] dark:text-[#d5e3d9] dark:hover:bg-[#33433a]">
            {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>
        </header>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-[#101f19]/60" />
          <Dialog.Content className="fixed inset-y-0 left-0 z-50 w-72 max-w-[calc(100%-2rem)]">
            <Dialog.Title className="sr-only">Workspace navigation</Dialog.Title>
            <Dialog.Description className="sr-only">Go to the overview, projects, or library.</Dialog.Description>
            <Sidebar onClose={() => setSidebarOpen(false)} onProfile={() => { setSidebarOpen(false); setProfileOpen(true); }} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <ProjectsProvider>
        <div id="workspace-content" tabIndex={-1} className="min-h-screen min-w-0 pt-14 lg:pl-60">
          <Outlet />
        </div>
      </ProjectsProvider>

      <ProfileModal isOpen={profileOpen} onClose={() => setProfileOpen(false)} />
      <Toaster position="bottom-right" richColors closeButton />
    </div>
  );
}
