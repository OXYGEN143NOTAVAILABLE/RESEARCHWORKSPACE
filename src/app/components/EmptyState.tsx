import React from 'react';
import { FileSearch, X } from 'lucide-react';

interface EmptyStateProps {
  searchQuery: string;
  hasFilters: boolean;
  onClearFilters: () => void;
}

export function EmptyState({ searchQuery, hasFilters, onClearFilters }: EmptyStateProps) {
  return (
    <div className="col-span-full flex flex-col items-center justify-center py-20 text-center">
      <div className="w-16 h-16 rounded-2xl bg-gray-100 flex items-center justify-center mb-5">
        <FileSearch className="w-8 h-8 text-gray-400" />
      </div>
      <h3 className="font-semibold text-gray-700 mb-1.5">No documents found</h3>
      <p className="text-sm text-gray-400 mb-6 max-w-xs">
        {searchQuery
          ? `No results for "${searchQuery}". Try different keywords or adjust the filters.`
          : 'No documents match the current filters. Try removing some filters.'}
      </p>
      {hasFilters && (
        <button
          onClick={onClearFilters}
          className="flex items-center gap-1.5 px-4 py-2 text-sm text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
          Clear all filters
        </button>
      )}
    </div>
  );
}
