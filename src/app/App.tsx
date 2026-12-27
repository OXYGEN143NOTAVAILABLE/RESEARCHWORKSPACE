import React, { useState } from 'react';
import { TopNav } from './components/TopNav';
import { RadialActionButton } from './components/RadialActionButton';
import { UploadModal } from './components/UploadModal';

export default function App() {
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  const handleUploadClick = () => {
    setIsUploadModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsUploadModalOpen(false);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <TopNav />
      
      {/* Main Content Area */}
      <main className="pt-20 px-6 pb-24 max-w-7xl mx-auto">
        <div className="space-y-6">
          <h1 className="text-3xl font-semibold text-gray-800">Document Repository</h1>
          <p className="text-gray-600">
            Welcome to the faculty document management system. Upload, search, and manage academic documents efficiently.
          </p>
          
          {/* Placeholder content */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <div key={item} className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
                <div className="h-32 bg-gray-100 rounded-md mb-4"></div>
                <h3 className="font-medium text-gray-800 mb-2">Document {item}</h3>
                <p className="text-sm text-gray-500">Sample document description</p>
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* Radial Action Button */}
      <RadialActionButton onUploadClick={handleUploadClick} />

      {/* Upload Modal */}
      <UploadModal isOpen={isUploadModalOpen} onClose={handleCloseModal} />
    </div>
  );
}
