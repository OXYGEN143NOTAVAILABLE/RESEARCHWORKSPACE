import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router';
import { Home, FolderOpen, Library, LogOut, X } from 'lucide-react';
import { ProfileModal } from './ProfileModal';
import { motion, AnimatePresence } from 'motion/react';

const NAV = [
  { label: 'Home',     path: '/',         icon: Home },
  { label: 'Projects', path: '/projects', icon: FolderOpen },
  { label: 'Library',  path: '/library',  icon: Library },
] as const;

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const isActive = (path: string) =>
    path === '/' ? pathname === '/' : pathname.startsWith(path);

  const goTo = (path: string) => {
    navigate(path);
    onClose();
  };

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="sidebar-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/20 z-50"
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen && (
          <motion.aside
            key="sidebar-panel"
            initial={{ x: -280 }}
            animate={{ x: 0 }}
            exit={{ x: -280 }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="fixed left-0 top-0 h-screen w-64 bg-white shadow-xl z-50 flex flex-col"
          >
            {/* Header row */}
            <div className="flex items-center justify-between px-4 pt-5 pb-4 flex-none">
              <button onClick={() => goTo('/')} className="text-left hover:opacity-75 transition-opacity min-w-0">
                <p className="text-sm font-semibold text-gray-800 tracking-tight leading-tight">Research Workspace</p>
                <p className="text-[11px] text-gray-400 mt-0.5">Student Portal · Spring 2026</p>
              </button>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 transition-colors flex-none ml-2"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Nav */}
            <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto">
              {NAV.map(({ label, path, icon: Icon }) => (
                <button
                  key={path}
                  onClick={() => goTo(path)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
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
            <div className="px-3 py-3 border-t border-gray-100 space-y-0.5 flex-none">
              <button
                onClick={() => { setIsProfileOpen(true); onClose(); }}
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
          </motion.aside>
        )}
      </AnimatePresence>

      <ProfileModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
    </>
  );
}
