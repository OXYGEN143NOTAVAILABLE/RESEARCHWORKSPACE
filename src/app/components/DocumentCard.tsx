import React from 'react';
import { FileText, Image as ImageIcon, Eye } from 'lucide-react';

interface DocumentCardProps {
  id: number;
  title: string;
  description: string;
  type: 'pdf' | 'image';
  thumbnail?: string;
  category?: string;
  status?: string;
  uploaderName?: string;
  onClick: () => void;
  onPreviewClick: (e: React.MouseEvent) => void;
  isPreviewActive?: boolean;
}

const statusColors: Record<string, string> = {
  Approved: 'bg-green-100 text-green-700',
  'Under Review': 'bg-amber-100 text-amber-700',
  Pending: 'bg-gray-100 text-gray-500',
};

export function DocumentCard({
  id,
  title,
  description,
  type,
  thumbnail,
  category,
  status,
  uploaderName,
  onClick,
  onPreviewClick,
  isPreviewActive,
}: DocumentCardProps) {
  return (
    <div
      onClick={onClick}
      className="relative bg-white border border-gray-200 rounded-xl overflow-hidden cursor-pointer transition-all hover:shadow-md hover:border-gray-300 group"
    >
      {/* Thumbnail */}
      <div className="relative h-[136px] overflow-hidden">
        {thumbnail ? (
          <img src={thumbnail} alt={title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
            <FileText className="w-10 h-10 text-blue-300" />
          </div>
        )}

        {/* File type badge */}
        <div className="absolute bottom-2 right-2 p-1.5 bg-white/90 rounded-md shadow-sm">
          {type === 'pdf' ? (
            <FileText className="w-4 h-4 text-blue-600" />
          ) : (
            <ImageIcon className="w-4 h-4 text-green-600" />
          )}
        </div>

        {/* Category badge */}
        {category && (
          <div className="absolute top-2 left-2">
            <span className="text-[10px] font-medium px-2 py-0.5 bg-white/90 text-gray-600 rounded-full shadow-sm">
              {category}
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4 pb-10">
        <h3 className="font-semibold text-gray-800 text-sm leading-snug mb-1 line-clamp-2">{title}</h3>
        <p className="text-xs text-gray-400 line-clamp-2 leading-relaxed">{description}</p>
      </div>

      {/* Footer */}
      <div className="absolute bottom-0 left-0 right-0 px-4 pb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {uploaderName && (
            <span className="text-[10px] text-gray-400 truncate max-w-[120px]">{uploaderName}</span>
          )}
          {status && (
            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${statusColors[status] ?? 'bg-gray-100 text-gray-500'}`}>
              {status}
            </span>
          )}
        </div>

        {/* Preview button */}
        <button
          onClick={onPreviewClick}
          className={`p-1.5 rounded-full border transition-all ${
            isPreviewActive
              ? 'opacity-100 bg-blue-50 border-blue-400'
              : 'opacity-0 group-hover:opacity-100 bg-white border-gray-200 hover:bg-blue-50 hover:border-blue-300'
          }`}
          aria-label="Preview document"
        >
          <Eye className={`w-3.5 h-3.5 ${isPreviewActive ? 'text-blue-600' : 'text-gray-500 hover:text-blue-600'}`} />
        </button>
      </div>
    </div>
  );
}
