import React, { useEffect, useRef } from 'react';
import { Search, X, SlidersHorizontal } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface SearchPanelProps {
  isOpen: boolean;
  onClose: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  filterCategory: string;
  onCategoryChange: (c: string) => void;
  filterStatus: string;
  onStatusChange: (s: string) => void;
  resultCount: number;
  totalCount: number;
}

export function SearchPanel({
  isOpen,
  onClose,
  searchQuery,
  onSearchChange,
  filterCategory,
  onCategoryChange,
  filterStatus,
  onStatusChange,
  resultCount,
  totalCount,
}: SearchPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      const t = setTimeout(() => inputRef.current?.focus(), 80);
      return () => clearTimeout(t);
    }
  }, [isOpen]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && isOpen) onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const hasActiveFilters = !!(searchQuery || filterCategory || filterStatus);

  const handleClearAll = () => {
    onSearchChange('');
    onCategoryChange('');
    onStatusChange('');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            className="fixed inset-0 top-16 bg-black/20 z-30"
          />

          {/* Panel */}
          <motion.div
            initial={{ y: -12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -12, opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="fixed top-16 left-0 right-0 bg-white border-b border-gray-200 z-40"
            style={{ boxShadow: '0 8px 24px rgba(0,0,0,0.08)' }}
          >
            <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-3">
              {/* Search input */}
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                <input
                  ref={inputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search by title or description…"
                  className="w-full pl-11 pr-10 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                />
                {searchQuery && (
                  <button
                    onClick={() => onSearchChange('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Filters + meta row */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                {/* Left: filter controls */}
                <div className="flex items-center gap-2 flex-wrap flex-1">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-gray-400 flex-none" />

                  <select
                    value={filterCategory}
                    onChange={(e) => onCategoryChange(e.target.value)}
                    className="px-3 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-700 cursor-pointer"
                  >
                    <option value="">All Fields</option>
                    <option value="Computer Science">Computer Science</option>
                    <option value="Biology">Biology</option>
                    <option value="Psychology">Psychology</option>
                    <option value="Engineering">Engineering</option>
                    <option value="Environmental Science">Environmental Science</option>
                    <option value="Education">Education</option>
                  </select>

                  <select
                    value={filterStatus}
                    onChange={(e) => onStatusChange(e.target.value)}
                    className="px-3 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-700 cursor-pointer"
                  >
                    <option value="">All Statuses</option>
                    <option value="Active">Active</option>
                    <option value="Planning">Planning</option>
                    <option value="On Hold">On Hold</option>
                    <option value="Completed">Completed</option>
                  </select>

                  {/* Active chips */}
                  {filterCategory && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 text-xs rounded-full border border-blue-200">
                      {filterCategory}
                      <button onClick={() => onCategoryChange('')} className="hover:text-blue-900">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                  {filterStatus && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 text-xs rounded-full border border-blue-200">
                      {filterStatus}
                      <button onClick={() => onStatusChange('')} className="hover:text-blue-900">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                </div>

                {/* Right: count + actions — always on same line, never wraps */}
                <div className="flex items-center gap-2 flex-none">
                  <span className="text-xs text-gray-400">
                    {resultCount === totalCount
                      ? `${totalCount} doc${totalCount !== 1 ? 's' : ''}`
                      : `${resultCount}/${totalCount}`}
                  </span>
                  {hasActiveFilters && (
                    <button
                      onClick={handleClearAll}
                      className="text-xs text-blue-600 hover:text-blue-700 transition-colors"
                    >
                      Clear all
                    </button>
                  )}
                  <button
                    onClick={onClose}
                    className="text-gray-400 hover:text-gray-600 transition-colors p-1"
                    aria-label="Close search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
