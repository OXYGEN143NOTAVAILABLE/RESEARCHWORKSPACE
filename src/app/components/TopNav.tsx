import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router';
import { User, LogOut, Home, FolderOpen } from 'lucide-react';

interface TopNavProps {
  onProfileClick: () => void;
}

export function TopNav({ onProfileClick }: TopNavProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const isHome = location.pathname === '/';
  const isProjects = location.pathname === '/projects' || location.pathname.startsWith('/project/');

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <nav className="fixed top-0 left-0 right-0 bg-white border-b border-gray-200 shadow-sm z-40">
      <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center gap-6 justify-between">
        {/* Left — wordmark */}
        <button onClick={() => navigate('/')} className="min-w-0 text-left hover:opacity-75 transition-opacity flex-none">
          <h1 className="text-base sm:text-lg font-semibold text-gray-800 tracking-tight truncate">
            <span className="hidden sm:inline">Research Workspace</span>
            <span className="sm:hidden">Research</span>
          </h1>
          <p className="text-[11px] text-gray-400 leading-none mt-0.5">Student Portal · Spring 2026</p>
        </button>

        {/* Center — primary nav */}
        <nav className="flex items-center gap-1 flex-1">
          <button
            onClick={() => navigate('/')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              isHome
                ? 'bg-gray-100 text-gray-800'
                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Home</span>
          </button>
          <button
            onClick={() => navigate('/projects')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              isProjects
                ? 'bg-gray-100 text-gray-800'
                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Projects</span>
          </button>
        </nav>

        {/* Right — profile */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="flex items-center gap-2.5 hover:bg-gray-50 rounded-full pl-2 pr-3 py-1.5 transition-colors"
            aria-label="Profile menu"
          >
            <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center flex-none">
              <span className="text-indigo-700 font-semibold text-xs">MS</span>
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-sm font-medium text-gray-700 leading-tight">Maria Santos</p>
              <p className="text-[10px] text-gray-400 leading-tight">Student</p>
            </div>
          </button>

          {/* Dropdown */}
          {isDropdownOpen && (
            <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-lg border border-gray-200 py-1.5 overflow-hidden">
              <button
                onClick={() => {
                  onProfileClick();
                  setIsDropdownOpen(false);
                }}
                className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-3 transition-colors"
              >
                <User className="w-4 h-4 text-gray-400" />
                View Profile
              </button>
              <div className="my-1 border-t border-gray-100" />
              <button
                onClick={() => setIsDropdownOpen(false)}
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
