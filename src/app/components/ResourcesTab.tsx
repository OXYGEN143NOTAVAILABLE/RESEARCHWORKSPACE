import React, { useState, useRef } from 'react';
import { FileText, Link2, Plus, ExternalLink, Filter, FileSpreadsheet, Archive, FlaskConical, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { resourcesByProject, RESOURCE_CATEGORIES, Resource } from '../data/resources';

interface ResourcesTabProps {
  projectId: number;
}

const fileTypeConfig: Record<string, { color: string; bg: string; icon: React.ReactNode }> = {
  PDF:  { color: 'text-red-600',    bg: 'bg-red-50',    icon: <FileText className="w-4 h-4 text-red-400" /> },
  DOCX: { color: 'text-blue-600',   bg: 'bg-blue-50',   icon: <FileText className="w-4 h-4 text-blue-400" /> },
  XLSX: { color: 'text-green-600',  bg: 'bg-green-50',  icon: <FileSpreadsheet className="w-4 h-4 text-green-400" /> },
  PPTX: { color: 'text-orange-600', bg: 'bg-orange-50', icon: <FileText className="w-4 h-4 text-orange-400" /> },
  ZIP:  { color: 'text-gray-600',   bg: 'bg-gray-100',  icon: <Archive className="w-4 h-4 text-gray-400" /> },
  SAV:  { color: 'text-purple-600', bg: 'bg-purple-50', icon: <FlaskConical className="w-4 h-4 text-purple-400" /> },
};

function ResourceRow({ resource, query = '' }: { resource: Resource; query?: string }) {
  const isLink = resource.type === 'link';
  const ft = resource.fileType ? fileTypeConfig[resource.fileType] : null;
  const icon = isLink
    ? <Link2 className="w-4 h-4 text-indigo-400" />
    : (ft?.icon ?? <FileText className="w-4 h-4 text-gray-400" />);
  const iconBg = isLink ? 'bg-indigo-50' : (ft?.bg ?? 'bg-gray-100');

  return (
    <div className="flex items-start gap-3 px-4 py-3.5 hover:bg-gray-50 transition-colors group cursor-pointer">
      {/* Type icon */}
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-none mt-0.5 ${iconBg}`}>
        {icon}
      </div>

      {/* Main content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-800 leading-snug group-hover:text-blue-600 transition-colors">
              {highlight(resource.title, query)}
            </p>
            {resource.description && (
              <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">
                {highlight(resource.description, query)}
              </p>
            )}
          </div>

          {/* Link open button */}
          {isLink && (
            <a
              href={resource.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={e => e.stopPropagation()}
              className="flex-none p-1.5 rounded-lg text-gray-300 hover:text-indigo-500 hover:bg-indigo-50 transition-colors opacity-0 group-hover:opacity-100 mt-0.5"
              title="Open link"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        {/* Meta row */}
        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          {isLink ? (
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-600">Link</span>
          ) : resource.fileType ? (
            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${ft?.bg ?? 'bg-gray-100'} ${ft?.color ?? 'text-gray-500'}`}>
              {resource.fileType}
            </span>
          ) : null}
          <span className="text-[10px] text-gray-400">
            Added by {resource.addedBy.split(' ')[0]} · {resource.addedAt}
          </span>
        </div>
      </div>
    </div>
  );
}

function highlight(text: string, query: string): React.ReactNode {
  if (!query.trim()) return text;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-amber-100 text-amber-900 rounded px-0.5">{text.slice(idx, idx + query.length)}</mark>
      {text.slice(idx + query.length)}
    </>
  );
}

export function ResourcesTab({ projectId }: ResourcesTabProps) {
  const all = resourcesByProject[projectId] ?? [];
  const [activeCategory, setActiveCategory] = useState('');
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  const q = query.trim().toLowerCase();

  const afterSearch = q
    ? all.filter(r =>
        r.title.toLowerCase().includes(q) ||
        r.description?.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.addedBy.toLowerCase().includes(q)
      )
    : all;

  const filtered = activeCategory ? afterSearch.filter(r => r.category === activeCategory) : afterSearch;

  const counts = RESOURCE_CATEGORIES.reduce<Record<string, number>>((acc, c) => {
    acc[c] = afterSearch.filter(r => r.category === c).length;
    return acc;
  }, {});

  // Group by category when showing all
  const grouped: Array<{ category: string; items: Resource[] }> = activeCategory
    ? [{ category: activeCategory, items: filtered }]
    : RESOURCE_CATEGORIES
        .map(c => ({ category: c, items: afterSearch.filter(r => r.category === c) }))
        .filter(g => g.items.length > 0);

  return (
    <div className="space-y-4">
      {/* Search bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
        <input
          ref={searchRef}
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search resources by title, description, or category…"
          className="w-full pl-9 pr-8 py-2.5 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-gray-400 transition-all"
        />
        {query && (
          <button
            onClick={() => { setQuery(''); searchRef.current?.focus(); }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <Filter className="w-3.5 h-3.5 text-gray-400 flex-none" />
          <button
            onClick={() => setActiveCategory('')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-all ${
              activeCategory === '' ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
            }`}
          >
            All <span className={`ml-1 ${activeCategory === '' ? 'opacity-70' : 'text-gray-400'}`}>{all.length}</span>
          </button>
          {RESOURCE_CATEGORIES.filter(c => counts[c] > 0).map(c => (
            <button
              key={c}
              onClick={() => setActiveCategory(activeCategory === c ? '' : c)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-all whitespace-nowrap ${
                activeCategory === c ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
              }`}
            >
              {c} <span className={`ml-1 ${activeCategory === c ? 'opacity-70' : 'text-gray-400'}`}>{counts[c]}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => toast.info('Add link coming soon.')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Link2 className="w-3 h-3" /> Add link
          </button>
          <button
            onClick={() => toast.info('Upload file coming soon.')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors"
          >
            <Plus className="w-3 h-3" /> Upload
          </button>
        </div>
      </div>

      {/* Grouped resource list */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center mb-4">
            <Link2 className="w-5 h-5 text-gray-400" />
          </div>
          <h3 className="font-medium text-gray-700 mb-1">{q ? 'No results found' : 'No resources yet'}</h3>
          <p className="text-sm text-gray-400 max-w-xs">
            {q
              ? `Nothing matched "${query}". Try different keywords.`
              : 'Add uploaded files or external links your team is using for research.'
            }
          </p>
          {q && (
            <button onClick={() => setQuery('')} className="mt-3 text-xs text-blue-600 hover:underline">
              Clear search
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <AnimatePresence mode="popLayout">
            {grouped.map(group => (
              <motion.div
                key={group.category}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className="bg-white border border-gray-200 rounded-xl overflow-hidden"
              >
                {/* Category header */}
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-100 bg-gray-50/60">
                  <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                    {group.category}
                  </p>
                  <span className="text-[10px] text-gray-400">{group.items.length} item{group.items.length !== 1 ? 's' : ''}</span>
                </div>

                {/* Rows */}
                <div className="divide-y divide-gray-50">
                  {group.items.map(r => (
                    <ResourceRow key={r.id} resource={r} query={query} />
                  ))}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
