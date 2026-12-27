import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ArrowLeft, Plus, Minus, Download, RotateCw } from 'lucide-react';
import { toast } from 'sonner';
import { documents } from '../data/documents';

export function ImageViewer() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [zoom, setZoom] = useState(() => (window.innerWidth < 640 ? 75 : 100));
  const [rotation, setRotation] = useState(0);

  const doc = documents.find((d) => d.id === Number(id));

  const zoomIn = () => setZoom((z) => Math.min(300, z + 25));
  const zoomOut = () => setZoom((z) => Math.max(25, z - 25));
  const rotate = () => setRotation((r) => (r + 90) % 360);

  const handleDownload = () => {
    const src = doc?.thumbnail;
    const title = doc?.title;
    if (!src || src === '#') { toast.error('File not available for download'); return; }
    const a = document.createElement('a');
    a.href = src;
    a.download = title ?? 'download';
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col">
      {/* Toolbar */}
      <div className="fixed top-0 left-0 right-0 h-14 bg-gray-900 border-b border-gray-800 z-50 flex items-center px-4 gap-3">
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-1.5 text-sm text-gray-300 hover:text-white hover:bg-gray-800 px-2.5 py-1.5 rounded-lg transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="font-medium">Back</span>
        </button>

        <div className="w-px h-5 bg-gray-700" />

        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-gray-100 truncate leading-tight">
            {doc?.title ?? `Image ${id}`}
          </p>
          <p className="text-[11px] text-gray-500 leading-tight">
            {doc?.documentType ?? 'Image'} · {doc?.fileInfo?.size ?? '—'} · {doc?.term ?? '—'}
          </p>
        </div>

        {/* Rotate */}
        <button
          onClick={rotate}
          className="p-2 text-gray-400 hover:text-gray-100 hover:bg-gray-800 rounded-lg transition-colors"
          title="Rotate 90°"
        >
          <RotateCw className="w-4 h-4" />
        </button>

        {/* Zoom controls */}
        <div className="flex items-center gap-1 bg-gray-800 rounded-lg p-1">
          <button
            onClick={zoomOut}
            disabled={zoom <= 25}
            className="p-1.5 hover:bg-gray-700 rounded-md transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            title="Zoom out"
          >
            <Minus className="w-3.5 h-3.5 text-gray-300" />
          </button>
          <span className="text-xs font-medium text-gray-300 min-w-[44px] text-center tabular-nums">
            {zoom}%
          </span>
          <button
            onClick={zoomIn}
            disabled={zoom >= 300}
            className="p-1.5 hover:bg-gray-700 rounded-md transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            title="Zoom in"
          >
            <Plus className="w-3.5 h-3.5 text-gray-300" />
          </button>
        </div>

        <button
          onClick={handleDownload}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-300 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
        >
          <Download className="w-4 h-4" />
          <span className="hidden sm:inline">Download</span>
        </button>
      </div>

      {/* Image canvas */}
      <div className="flex-1 overflow-auto pt-14 flex items-center justify-center p-10 min-h-screen">
        {doc?.thumbnail ? (
          <div
            className="transition-transform duration-200 ease-out"
            style={{
              zoom: `${zoom}%`,
              transform: `rotate(${rotation}deg)`,
              transformOrigin: 'center center',
            }}
          >
            <img
              src={doc.thumbnail}
              alt={doc.title}
              className="max-w-none rounded shadow-2xl block"
              style={{ maxHeight: '80vh' }}
              draggable={false}
            />
          </div>
        ) : (
          <div className="text-gray-500 text-sm">Image not available</div>
        )}
      </div>

      {/* Bottom meta strip */}
      {doc && (
        <div className="fixed bottom-0 left-0 right-0 bg-gray-900/80 backdrop-blur-sm border-t border-gray-800 px-6 py-3 flex items-center gap-4 text-xs text-gray-500">
          <span>{doc.uploader.name}</span>
          <span>·</span>
          <span>{doc.submissionDate}</span>
          <span>·</span>
          <span
            className={
              doc.status === 'Approved'
                ? 'text-green-400'
                : doc.status === 'Under Review'
                ? 'text-amber-400'
                : 'text-gray-400'
            }
          >
            {doc.status}
          </span>
        </div>
      )}
    </div>
  );
}
