import React from 'react';
import { FileText, Image as ImageIcon, Eye } from 'lucide-react';

interface DocumentCardProps {
  id: number;
  title: string;
  description: string;
  type: 'pdf' | 'image';
  thumbnail?: string;
  onClick: () => void;
  onPreviewClick: (e: React.MouseEvent) => void;
  isPreviewActive?: boolean;
}

export function DocumentCard({ id, title, description, type, thumbnail, onClick, onPreviewClick, isPreviewActive }: DocumentCardProps) {
  return (
    <div
      onClick={onClick}
      className="relative bg-white border border-gray-200 rounded-lg overflow-hidden cursor-pointer transition-all hover:shadow-lg group"
    >
      {/* Thumbnail */}
      <div className="relative h-[140px] bg-gray-100 overflow-hidden">
        {thumbnail ? (
          <img src={thumbnail} alt={title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-gray-200"></div>
        )}
        
        {/* File Type Icon Overlay */}
        <div className="absolute bottom-2 right-2 p-2 bg-white bg-opacity-90 rounded-md shadow-sm group-hover:bg-opacity-100 transition-all">
          {type === 'pdf' ? (
            <FileText className="w-5 h-5 text-blue-600" />
          ) : (
            <ImageIcon className="w-5 h-5 text-green-600" />
          )}
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
        <h3 className="font-semibold text-gray-800 mb-1">{title}</h3>
        <p className="text-sm text-gray-500">{description}</p>
      </div>
      
      {/* Preview Icon - Bottom Right Corner */}
      <button
        onClick={onPreviewClick}
        className={`absolute bottom-4 right-4 p-2 rounded-full shadow-md border transition-all ${
          isPreviewActive 
            ? 'opacity-100 bg-blue-50 border-blue-400' 
            : 'opacity-0 group-hover:opacity-100 bg-white border-gray-200 hover:bg-blue-50 hover:border-blue-300'
        }`}
        aria-label="Preview document"
      >
        <Eye className={`w-4 h-4 ${isPreviewActive ? 'text-blue-600' : 'text-gray-600 hover:text-blue-600'}`} />
      </button>
    </div>
  );
}