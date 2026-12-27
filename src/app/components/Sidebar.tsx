import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router';
import { Home, FolderOpen, Library, LogOut } from 'lucide-react';
import { ProfileModal } from './ProfileModal';

const NAV = [
  { label: 'Home',     path: '/',         icon: Home },
  { label: 'Projects', path: '/projects', icon: FolderOpen },
  { label: 'Library',  path: '/library',  icon: Library },
] as const;

export function Sidebar() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const isActive = (path: string) =>
    path === '/' ? pathname === '/' : pathname.startsWith(path);

  return (
    <>
      <aside className="fixed left-0 top-0 h-screen w-56 bg-white border-r border-gray-200 flex flex-col z-40">

        {/* Wordmark */}
        <div className="px-4 pt-5 pb-4">
          <button onClick={() => navigate('/')} className="text-left hover:opacity-75 transition-opacity w-full">
            <p className="text-sm font-semibold text-gray-800 tracking-tight leading-tight">Research Workspace</p>
            <p className="text-[11px] text-gray-400 mt-0.5">Student Portal · Spring 2026</p>
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto">
          {NAV.map(({ label, path, icon: Icon }) => (
            <button
              key={path}
              onClick={() => navigate(path)}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors text-left ${
                isActive(path)
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-800'
              }`}
            >
              <Icon className={`w-4 h-4 flex-none ${isActive(path) ? 'text-blue-500' : 'text-gray-400'}`} />
              {label}
            </button>
          ))}
        </nav>

        {/* Profile */}
        <div className="px-3 py-3 border-t border-gray-100 space-y-0.5">
          <button
            onClick={() => setIsProfileOpen(true)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors text-left"
          >
            <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center flex-none">
              <span className="text-indigo-700 font-semibold text-[11px]">MS</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-gray-700 leading-tight truncate">Maria Santos</p>
              <p className="text-[10px] text-gray-400 leading-tight">Student</p>
            </div>
          </button>
          <button
            onClick={() => {}}
            className="w-full flex items-center gap-3 px-3 py-1.5 rounded-lg text-sm text-red-400 hover:bg-red-50 hover:text-red-600 transition-colors text-left"
          >
            <LogOut className="w-4 h-4 flex-none" />
            Sign out
          </button>
        </div>

      </aside>

      <ProfileModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
    </>
  );
}
