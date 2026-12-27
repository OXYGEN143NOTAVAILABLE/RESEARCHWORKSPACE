import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router';
import { ArrowUpDown } from 'lucide-react';
import { DocumentCard } from './DocumentCard';
import { ImageModal } from './ImageModal';
import { TopNav } from './TopNav';
import { RadialActionButton } from './RadialActionButton';
import { UploadModal } from './UploadModal';
import { DocumentPreviewPanel } from './DocumentPreviewPanel';
import { SearchPanel } from './SearchPanel';
import { ProfileModal } from './ProfileModal';
import { EmptyState } from './EmptyState';
import { documents, Document } from '../data/documents';

export function DocumentLibrary() {
  const navigate = useNavigate();

  // Modals / panels
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{ url: string; title: string } | null>(null);
  const [previewDocument, setPreviewDocument] = useState<Document | null>(null);

  // Search / filter / sort
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  const filteredDocuments = useMemo(() => {
    let result = [...documents];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (d) =>
          d.title.toLowerCase().includes(q) ||
          d.description.toLowerCase().includes(q) ||
          d.uploader.name.toLowerCase().includes(q)
      );
    }
    if (filterCategory) result = result.filter((d) => d.category === filterCategory);
    if (filterStatus) result = result.filter((d) => d.status === filterStatus);

    result.sort((a, b) => {
      if (sortBy === 'newest') return b.id - a.id;
      if (sortBy === 'oldest') return a.id - b.id;
      if (sortBy === 'az') return a.title.localeCompare(b.title);
      if (sortBy === 'za') return b.title.localeCompare(a.title);
      return 0;
    });

    return result;
  }, [searchQuery, filterCategory, filterStatus, sortBy]);

  const hasActiveFilters = !!(searchQuery || filterCategory || filterStatus);

  const handleClearFilters = () => {
    setSearchQuery('');
    setFilterCategory('');
    setFilterStatus('');
  };

  const handleCardClick = (doc: Document) => {
    if (doc.type === 'pdf') {
      navigate(`/document/${doc.id}`);
    } else {
      setSelectedImage({
        url: doc.thumbnail || '',
        title: doc.title,
      });
    }
  };

  const handlePreviewClick = (e: React.MouseEvent, doc: Document) => {
    e.stopPropagation();
    setPreviewDocument(previewDocument?.id === doc.id ? null : doc);
  };

  const handleViewDocument = () => {
    if (!previewDocument) return;
    if (previewDocument.type === 'pdf') {
      navigate(`/document/${previewDocument.id}`);
    } else {
      setSelectedImage({
        url: previewDocument.thumbnail || '',
        title: previewDocument.title,
      });
    }
    setPreviewDocument(null);
  };

  const handleSearchToggle = () => {
    setIsSearchOpen((prev) => !prev);
  };

  const handleHomeClick = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setPreviewDocument(null);
    setIsSearchOpen(false);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <TopNav onProfileClick={() => setIsProfileOpen(true)} />

      {/* Search Panel */}
      <SearchPanel
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filterCategory={filterCategory}
        onCategoryChange={setFilterCategory}
        filterStatus={filterStatus}
        onStatusChange={setFilterStatus}
        resultCount={filteredDocuments.length}
        totalCount={documents.length}
      />

      {/* Document Preview Panel */}
      {previewDocument && (
        <DocumentPreviewPanel
          document={previewDocument}
          isOpen={!!previewDocument}
          onClose={() => setPreviewDocument(null)}
          onViewDocument={handleViewDocument}
        />
      )}

      {/* Main Content */}
      <main
        className="pt-20 px-6 pb-24 max-w-7xl mx-auto transition-all duration-300"
        style={{ marginLeft: previewDocument ? '360px' : '0' }}
      >
        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-semibold text-gray-800">Document Repository</h1>
            <p className="text-gray-500 mt-1">
              Upload, search, and manage academic documents for the faculty.
            </p>
          </div>

          {/* Sort / Count Bar */}
          <div className="flex items-center justify-between pt-2">
            <p className="text-sm text-gray-400">
              {hasActiveFilters
                ? `${filteredDocuments.length} of ${documents.length} documents`
                : `${documents.length} documents`}
            </p>
            <div className="flex items-center gap-2">
              <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="text-xs bg-white border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-700 cursor-pointer"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="az">A → Z</option>
                <option value="za">Z → A</option>
              </select>
            </div>
          </div>

          {/* Active filter indicators */}
          {hasActiveFilters && (
            <div className="flex items-center gap-2 flex-wrap -mt-2">
              {filterCategory && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 text-xs rounded-full border border-blue-200">
                  {filterCategory}
                </span>
              )}
              {filterStatus && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 text-xs rounded-full border border-blue-200">
                  {filterStatus}
                </span>
              )}
              {searchQuery && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-gray-100 text-gray-600 text-xs rounded-full">
                  "{searchQuery}"
                </span>
              )}
              <button
                onClick={handleClearFilters}
                className="text-xs text-blue-600 hover:underline ml-1"
              >
                Clear filters
              </button>
            </div>
          )}

          {/* Document Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDocuments.length > 0 ? (
              filteredDocuments.map((doc) => (
                <DocumentCard
                  key={doc.id}
                  id={doc.id}
                  title={doc.title}
                  description={doc.description}
                  type={doc.type}
                  thumbnail={doc.thumbnail}
                  category={doc.category}
                  status={doc.status}
                  uploaderName={doc.uploader.name}
                  onClick={() => handleCardClick(doc)}
                  onPreviewClick={(e) => handlePreviewClick(e, doc)}
                  isPreviewActive={previewDocument?.id === doc.id}
                />
              ))
            ) : (
              <EmptyState
                searchQuery={searchQuery}
                hasFilters={hasActiveFilters}
                onClearFilters={handleClearFilters}
              />
            )}
          </div>
        </div>
      </main>

      {/* Radial Action Button */}
      <RadialActionButton
        onUploadClick={() => setIsUploadModalOpen(true)}
        onSearchClick={handleSearchToggle}
        onHomeClick={handleHomeClick}
        onProfileClick={() => setIsProfileOpen(true)}
      />

      {/* Modals */}
      <UploadModal isOpen={isUploadModalOpen} onClose={() => setIsUploadModalOpen(false)} />
      <ProfileModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
      <ImageModal
        isOpen={!!selectedImage}
        onClose={() => setSelectedImage(null)}
        imageUrl={selectedImage?.url || ''}
        title={selectedImage?.title || ''}
      />
    </div>
  );
}
