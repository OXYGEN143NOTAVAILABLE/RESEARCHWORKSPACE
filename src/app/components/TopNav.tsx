import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router';
import { User, LogOut } from 'lucide-react';
import { signOut } from '../utils/api';

interface TopNavProps {
  onProfileClick: () => void;
}

const NAV_LINKS = [
  { label: 'Home',     path: '/' },
  { label: 'Projects', path: '/projects' },
  { label: 'Library',  path: '/library' },
] as const;

export function TopNav({ onProfileClick }: TopNavProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isActive = (path: string) =>
    path === '/' ? pathname === '/' : pathname.startsWith(path);

  return (
    <nav className="fixed top-0 left-0 right-0 bg-white border-b border-gray-200 shadow-sm z-40">
      <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between gap-4">

        {/* Left — wordmark */}
        <button
          onClick={() => navigate('/')}
          className="text-left hover:opacity-75 transition-opacity flex-none"
        >
          <span className="text-base font-semibold text-gray-800 tracking-tight">
            <span className="hidden sm:inline">Research Workspace</span>
            <span className="sm:hidden">RW</span>
          </span>
        </button>

        {/* Center — main nav */}
        <div className="hidden sm:flex items-center gap-1">
          {NAV_LINKS.map(({ label, path }) => (
            <button
              key={path}
              onClick={() => navigate(path)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                isActive(path)
                  ? 'text-gray-900 bg-gray-100'
                  : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Right — profile */}
        <div className="relative flex-none" ref={dropdownRef}>
          <button
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="flex items-center gap-2 hover:bg-gray-50 rounded-full pl-1.5 pr-2.5 py-1 transition-colors"
            aria-label="Profile menu"
          >
            <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center flex-none">
              <span className="text-indigo-700 font-semibold text-[11px]">MS</span>
            </div>
            <span className="hidden sm:block text-sm font-medium text-gray-700">Maria</span>
          </button>

          {isDropdownOpen && (
            <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-200 py-1.5 overflow-hidden">
              <button
                onClick={() => { onProfileClick(); setIsDropdownOpen(false); }}
                className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-3 transition-colors"
              >
                <User className="w-4 h-4 text-gray-400" />
                View Profile
              </button>
              <div className="my-1 border-t border-gray-100" />
              <button
                onClick={() => { setIsDropdownOpen(false); signOut(); }}
                className="w-full px-4 py-2.5 text-left text-sm text-red-500 hover:bg-red-50 flex items-center gap-3 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          )}
        </div>

      </div>
    </nav>
  );
}
