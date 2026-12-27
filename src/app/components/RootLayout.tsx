import React, { useState } from 'react';
import { Outlet } from 'react-router';
import { Toaster } from './ui/sonner';
import { Sidebar } from './Sidebar';
import { Menu, Moon, Sun } from 'lucide-react';
import { ProjectsProvider } from '../context/ProjectsContext';
import { useDarkMode } from '../context/AppStore';

export function RootLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dark, setDark] = useDarkMode();

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Fixed header bar */}
      <header className="fixed top-0 left-0 right-0 h-14 bg-white border-b border-gray-200 z-40 flex items-center px-4 gap-3">
        <button
          onClick={() => setSidebarOpen(true)}
          className="p-2 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors flex-none"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <p className="text-sm font-semibold text-gray-800 tracking-tight flex-1 min-w-0 truncate">
          Research Workspace
        </p>

        {/* Dark mode toggle */}
        <button
          onClick={() => setDark(!dark)}
          className="p-2 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors flex-none"
          aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {dark
            ? <Sun className="w-4 h-4" />
            : <Moon className="w-4 h-4" />
          }
        </button>

        <button
          onClick={() => setSidebarOpen(true)}
          className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center hover:bg-indigo-200 transition-colors flex-none"
          aria-label="Open menu"
        >
          <span className="text-indigo-700 font-semibold text-xs">MS</span>
        </button>
      </header>

      {/* Sidebar drawer */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Page content — clears fixed header */}
      <ProjectsProvider>
        <div className="pt-14 min-h-screen">
          <Outlet />
        </div>
      </ProjectsProvider>

      <Toaster position="bottom-right" richColors closeButton />
    </div>
  );
}
