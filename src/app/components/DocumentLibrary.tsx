import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import { DocumentCard } from './DocumentCard';
import { ImageModal } from './ImageModal';
import { TopNav } from './TopNav';
import { RadialActionButton } from './RadialActionButton';
import { UploadModal } from './UploadModal';

// Mock document data
const documents = [
  { id: 1, title: 'Document 1', description: 'Sample document description', type: 'pdf' as const },
  { id: 2, title: 'Document 2', description: 'Sample document description', type: 'image' as const, thumbnail: 'https://images.unsplash.com/photo-1568667256549-094345857637?w=400' },
  { id: 3, title: 'Document 3', description: 'Sample document description', type: 'pdf' as const },
  { id: 4, title: 'Document 4', description: 'Sample document description', type: 'image' as const, thumbnail: 'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?w=400' },
  { id: 5, title: 'Document 5', description: 'Sample document description', type: 'pdf' as const },
  { id: 6, title: 'Document 6', description: 'Sample document description', type: 'image' as const, thumbnail: 'https://images.unsplash.com/photo-1497032628192-86f99bcd76bc?w=400' },
];

export function DocumentLibrary() {
  const navigate = useNavigate();
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{ url: string; title: string } | null>(null);

  const handleCardClick = (doc: typeof documents[0]) => {
    if (doc.type === 'pdf') {
      navigate(`/document/${doc.id}`);
    } else {
      setSelectedImage({
        url: doc.thumbnail || 'https://images.unsplash.com/photo-1568667256549-094345857637?w=800',
        title: doc.title,
      });
    }
  };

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
          
          {/* Document Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
            {documents.map((doc) => (
              <DocumentCard
                key={doc.id}
                id={doc.id}
                title={doc.title}
                description={doc.description}
                type={doc.type}
                thumbnail={doc.thumbnail}
                onClick={() => handleCardClick(doc)}
              />
            ))}
          </div>
        </div>
      </main>

      {/* Radial Action Button */}
      <RadialActionButton onUploadClick={handleUploadClick} />

      {/* Upload Modal */}
      <UploadModal isOpen={isUploadModalOpen} onClose={handleCloseModal} />

      {/* Image Viewer Modal */}
      <ImageModal
        isOpen={!!selectedImage}
        onClose={() => setSelectedImage(null)}
        imageUrl={selectedImage?.url || ''}
        title={selectedImage?.title || ''}
      />
    </div>
  );
}
