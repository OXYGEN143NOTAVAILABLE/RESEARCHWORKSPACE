import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import { DocumentCard } from './DocumentCard';
import { ImageModal } from './ImageModal';
import { TopNav } from './TopNav';
import { RadialActionButton } from './RadialActionButton';
import { UploadModal } from './UploadModal';
import { DocumentPreviewPanel } from './DocumentPreviewPanel';

// Mock document data
const documents = [
  { 
    id: 1, 
    title: 'Document 1', 
    description: 'Sample document description', 
    type: 'pdf' as const,
    uploader: { name: 'Dr. Sarah Johnson', avatar: '' },
    status: 'Approved',
    submissionDate: 'January 15, 2026',
    documentType: 'Research Paper',
    academicYear: '2025-2026',
    term: 'Spring 2026',
    fileInfo: { type: 'PDF', size: '2.4 MB' },
    activityLog: [
      { date: 'January 15, 2026', action: 'Document uploaded' },
      { date: 'January 16, 2026', action: 'Document approved by Dean' },
      { date: 'January 18, 2026', action: 'Published to repository' },
    ]
  },
  { 
    id: 2, 
    title: 'Document 2', 
    description: 'Sample document description', 
    type: 'image' as const, 
    thumbnail: 'https://images.unsplash.com/photo-1568667256549-094345857637?w=400',
    uploader: { name: 'Prof. Michael Chen', avatar: '' },
    status: 'Under Review',
    submissionDate: 'January 18, 2026',
    documentType: 'Lecture Notes',
    academicYear: '2025-2026',
    term: 'Spring 2026',
    fileInfo: { type: 'JPG', size: '1.8 MB' },
    activityLog: [
      { date: 'January 18, 2026', action: 'Document uploaded' },
      { date: 'January 19, 2026', action: 'Sent for review' },
    ]
  },
  { 
    id: 3, 
    title: 'Document 3', 
    description: 'Sample document description', 
    type: 'pdf' as const,
    uploader: { name: 'Dr. Emily Watson', avatar: '' },
    status: 'Approved',
    submissionDate: 'January 12, 2026',
    documentType: 'Course Syllabus',
    academicYear: '2025-2026',
    term: 'Spring 2026',
    fileInfo: { type: 'PDF', size: '0.8 MB' },
    activityLog: [
      { date: 'January 12, 2026', action: 'Document uploaded' },
      { date: 'January 13, 2026', action: 'Document approved' },
    ]
  },
  { 
    id: 4, 
    title: 'Document 4', 
    description: 'Sample document description', 
    type: 'image' as const, 
    thumbnail: 'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?w=400',
    uploader: { name: 'Prof. David Martinez', avatar: '' },
    status: 'Approved',
    submissionDate: 'January 10, 2026',
    documentType: 'Presentation Slides',
    academicYear: '2025-2026',
    term: 'Spring 2026',
    fileInfo: { type: 'PNG', size: '3.2 MB' },
    activityLog: [
      { date: 'January 10, 2026', action: 'Document uploaded' },
      { date: 'January 11, 2026', action: 'Document approved' },
    ]
  },
  { 
    id: 5, 
    title: 'Document 5', 
    description: 'Sample document description', 
    type: 'pdf' as const,
    uploader: { name: 'Dr. Lisa Anderson', avatar: '' },
    status: 'Pending',
    submissionDate: 'January 20, 2026',
    documentType: 'Assignment Sheet',
    academicYear: '2025-2026',
    term: 'Spring 2026',
    fileInfo: { type: 'PDF', size: '0.5 MB' },
    activityLog: [
      { date: 'January 20, 2026', action: 'Document uploaded' },
    ]
  },
  { 
    id: 6, 
    title: 'Document 6', 
    description: 'Sample document description', 
    type: 'image' as const, 
    thumbnail: 'https://images.unsplash.com/photo-1497032628192-86f99bcd76bc?w=400',
    uploader: { name: 'Prof. Robert Taylor', avatar: '' },
    status: 'Approved',
    submissionDate: 'January 8, 2026',
    documentType: 'Infographic',
    academicYear: '2025-2026',
    term: 'Spring 2026',
    fileInfo: { type: 'JPG', size: '2.1 MB' },
    activityLog: [
      { date: 'January 8, 2026', action: 'Document uploaded' },
      { date: 'January 9, 2026', action: 'Document approved' },
    ]
  },
];

export function DocumentLibrary() {
  const navigate = useNavigate();
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{ url: string; title: string } | null>(null);
  const [previewDocument, setPreviewDocument] = useState<typeof documents[0] | null>(null);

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
  
  const handlePreviewClick = (e: React.MouseEvent, doc: typeof documents[0]) => {
    e.stopPropagation();
    // Toggle behavior: if clicking the same document, close the panel
    if (previewDocument?.id === doc.id) {
      setPreviewDocument(null);
    } else {
      setPreviewDocument(doc);
    }
  };
  
  const handleViewDocument = () => {
    if (previewDocument) {
      if (previewDocument.type === 'pdf') {
        navigate(`/document/${previewDocument.id}`);
      } else {
        setSelectedImage({
          url: previewDocument.thumbnail || 'https://images.unsplash.com/photo-1568667256549-094345857637?w=800',
          title: previewDocument.title,
        });
      }
      setPreviewDocument(null);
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
      
      {/* Document Preview Panel */}
      {previewDocument && (
        <DocumentPreviewPanel
          document={previewDocument}
          isOpen={!!previewDocument}
          onClose={() => setPreviewDocument(null)}
          onViewDocument={handleViewDocument}
        />
      )}
      
      {/* Main Content Area - Adjusts when preview panel is open */}
      <main 
        className="pt-20 px-6 pb-24 max-w-7xl mx-auto transition-all duration-300"
        style={{
          marginLeft: previewDocument ? '360px' : '0',
        }}
      >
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
                onPreviewClick={(e) => handlePreviewClick(e, doc)}
                isPreviewActive={previewDocument?.id === doc.id}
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