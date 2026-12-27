import { useState, useRef, useEffect } from 'react';
import { RadialActionButton } from './components/RadialActionButton';
import { UploadModal } from './components/UploadModal';

export default function App() {
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  const handleCenterClick = () => {
    setIsUploadModalOpen(true);
  };

  const handleAction = (action: string) => {
    console.log(`Action triggered: ${action}`);
    // Handle navigation actions here
    if (action === 'upload') {
      setIsUploadModalOpen(true);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-8">
      <div className="text-center">
        <div className="mb-8">
          <h1 className="text-3xl font-semibold text-slate-800 mb-2">
            School Repository System
          </h1>
          <p className="text-slate-600">Faculty Document Management</p>
        </div>

        <RadialActionButton
          onCenterClick={handleCenterClick}
          onAction={handleAction}
        />

        <div className="mt-12 text-sm text-slate-500">
          <p>Hover or tap and hold to reveal actions</p>
        </div>
      </div>

      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
      />
    </div>
  );
}
