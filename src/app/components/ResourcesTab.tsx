import React, { useState } from 'react';
import { FileText, Link2, Plus, ExternalLink, Filter } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { resourcesByProject, RESOURCE_CATEGORIES, Resource } from '../data/resources';

interface ResourcesTabProps {
  projectId: number;
}

const fileTypeColors: Record<string, string> = {
  PDF:  'bg-red-50 text-red-600',
  DOCX: 'bg-blue-50 text-blue-600',
  XLSX: 'bg-green-50 text-green-600',
  PPTX: 'bg-orange-50 text-orange-600',
  ZIP:  'bg-gray-100 text-gray-600',
  SAV:  'bg-purple-50 text-purple-600',
};

function ResourceCard({ resource }: { resource: Resource }) {
  const isLink = resource.type === 'link';

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 flex gap-3 hover:shadow-sm hover:border-gray-300 transition-all cursor-pointer group">
      {/* Icon */}
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-none ${isLink ? 'bg-indigo-50' : 'bg-gray-100'}`}>
        {isLink
          ? <Link2 className="w-4 h-4 text-indigo-400" />
          : <FileText className="w-4 h-4 text-gray-400" />
        }
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-medium text-gray-800 leading-snug truncate">{resource.title}</p>
            {resource.description && (
              <p className="text-xs text-gray-400 mt-0.5 line-clamp-2">{resource.description}</p>
            )}
          </div>
          {/* Open link */}
          {isLink && (
            <a
              href={resource.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={e => e.stopPropagation()}
              className="flex-none p-1.5 rounded-lg text-gray-300 hover:text-indigo-500 hover:bg-indigo-50 transition-colors opacity-0 group-hover:opacity-100"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        {/* Footer meta */}
        <div className="flex items-center gap-2 mt-2 flex-wrap">
          {!isLink && resource.fileType && (
            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${fileTypeColors[resource.fileType] ?? 'bg-gray-100 text-gray-500'}`}>
              {resource.fileType}
            </span>
          )}
          {isLink && (
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-600">Link</span>
          )}
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">{resource.category}</span>
          <span className="text-[10px] text-gray-400">{resource.addedBy.split(' ')[0]} · {resource.addedAt}</span>
        </div>
      </div>
    </div>
  );
}

export function ResourcesTab({ projectId }: ResourcesTabProps) {
  const all = resourcesByProject[projectId] ?? [];
  const [activeCategory, setActiveCategory] = useState('');

  const filtered = activeCategory ? all.filter(r => r.category === activeCategory) : all;

  const counts = RESOURCE_CATEGORIES.reduce<Record<string, number>>((acc, c) => {
    acc[c] = all.filter(r => r.category === c).length;
    return acc;
  }, {});

  return (
    <div className="space-y-4">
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

      {/* Resource list */}
      {filtered.length > 0 ? (
        <div className="space-y-2">
          <AnimatePresence mode="popLayout">
            {filtered.map(r => (
              <motion.div
                key={r.id}
                layout
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.15 }}
              >
                <ResourceCard resource={r} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center mb-4">
            <Link2 className="w-5 h-5 text-gray-400" />
          </div>
          <h3 className="font-medium text-gray-700 mb-1">No resources yet</h3>
          <p className="text-sm text-gray-400 max-w-xs">Add uploaded files or external links your team is using for research.</p>
        </div>
      )}
    </div>
  );
}
