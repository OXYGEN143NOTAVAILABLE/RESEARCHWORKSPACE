import React from 'react';
import { useNavigate, useParams } from 'react-router';
import { ArrowLeft, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';

export function DocumentViewer() {
  const navigate = useNavigate();
  const { id } = useParams();

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Top Navigation Bar */}
      <div className="fixed top-0 left-0 right-0 h-16 bg-white border-b border-gray-200 z-50 flex items-center px-6 shadow-sm">
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2 text-gray-700 hover:text-gray-900 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="font-medium">Back</span>
        </button>
        
        <div className="flex-1 text-center">
          <h2 className="font-semibold text-gray-800">Document {id}</h2>
        </div>
        
        <div className="flex items-center gap-4">
          <button className="p-2 hover:bg-gray-100 rounded transition-colors" title="Zoom Out">
            <ZoomOut className="w-5 h-5 text-gray-600" />
          </button>
          <button className="p-2 hover:bg-gray-100 rounded transition-colors" title="Zoom In">
            <ZoomIn className="w-5 h-5 text-gray-600" />
          </button>
          <button className="p-2 hover:bg-gray-100 rounded transition-colors" title="Fullscreen">
            <Maximize2 className="w-5 h-5 text-gray-600" />
          </button>
        </div>
      </div>

      {/* PDF Viewer Area */}
      <div className="pt-16 h-screen overflow-auto">
        <div className="max-w-4xl mx-auto p-8">
          <div className="bg-white shadow-lg rounded-lg overflow-hidden">
            {/* Simulated PDF Content */}
            <div className="p-12 space-y-8">
              <div className="text-center mb-8">
                <h1 className="text-3xl font-bold text-gray-800 mb-4">Document {id}</h1>
                <p className="text-gray-600">Sample PDF Document Viewer</p>
              </div>
              
              {/* Simulated PDF Pages */}
              {[1, 2, 3].map((page) => (
                <div key={page} className="border border-gray-200 p-8 bg-gray-50 rounded">
                  <div className="text-sm text-gray-500 mb-4">Page {page}</div>
                  <div className="space-y-3">
                    <div className="h-4 bg-gray-300 rounded w-full"></div>
                    <div className="h-4 bg-gray-300 rounded w-11/12"></div>
                    <div className="h-4 bg-gray-300 rounded w-full"></div>
                    <div className="h-4 bg-gray-300 rounded w-10/12"></div>
                    <div className="h-4 bg-gray-300 rounded w-full"></div>
                    <div className="h-4 bg-gray-300 rounded w-9/12"></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
