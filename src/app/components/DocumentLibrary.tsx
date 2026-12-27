import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { ArrowUpDown, Command } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { DocumentCard } from './DocumentCard';
import { ImageModal } from './ImageModal';
import { TopNav } from './TopNav';
import { RadialActionButton } from './RadialActionButton';
import { UploadModal } from './UploadModal';
import { DocumentPreviewPanel } from './DocumentPreviewPanel';
import { SearchPanel } from './SearchPanel';
import { ProfileModal } from './ProfileModal';
import { EmptyState } from './EmptyState';
import { StatsBar } from './StatsBar';
import { SkeletonCard } from './SkeletonCard';
import { documents as initialDocuments, Document } from '../data/documents';

const MY_NAME = 'Dr. Sarah Johnson';

export function DocumentLibrary() {
  const navigate = useNavigate();

  // Document list — in state so uploads can be added optimistically
  const [docList, setDocList] = useState<Document[]>(initialDocuments);

  // Loading skeleton
  const [isLoading, setIsLoading] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setIsLoading(false), 700);
    return () => clearTimeout(t);
  }, []);

  // Panels / modals
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{ url: string; title: string } | null>(null);
  const [previewDocument, setPreviewDocument] = useState<Document | null>(null);

  // View mode
  const [viewMode, setViewMode] = useState<'all' | 'mine'>('all');

  // Search / filter / sort
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  // Mobile detection
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);
  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, []);

  // Keyboard shortcut: Cmd+K or / to open search
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
      if (
        e.key === '/' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement) &&
        !(e.target instanceof HTMLSelectElement)
      ) {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Base list before search/filter (apply My Docs first)
  const baseList = useMemo(
    () => (viewMode === 'mine' ? docList.filter((d) => d.uploader.name === MY_NAME) : docList),
    [docList, viewMode]
  );

  const filteredDocuments = useMemo(() => {
    let result = [...baseList];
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
  }, [baseList, searchQuery, filterCategory, filterStatus, sortBy]);

  const hasActiveFilters = !!(searchQuery || filterCategory || filterStatus);

  const handleClearFilters = () => {
    setSearchQuery('');
    setFilterCategory('');
    setFilterStatus('');
  };

  // Upload success — add document to list optimistically
  const handleUploadSuccess = (formData: {
    title: string;
    description: string;
    documentType: string;
    category: string;
    academicYear: string;
    term: string;
  }) => {
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    const newDoc: Document = {
      id: Date.now(),
      title: formData.title || 'Untitled Document',
      description: formData.description || 'No description provided.',
      category: formData.category || 'Course Materials',
      type: 'pdf',
      uploader: { name: MY_NAME, avatar: '' },
      status: 'Pending',
      submissionDate: dateStr,
      documentType: formData.documentType || 'Document',
      academicYear: formData.academicYear || '2025–2026',
      term: formData.term || 'Spring 2026',
      fileInfo: { type: 'PDF', size: '—' },
      activityLog: [{ date: dateStr, action: 'Document uploaded' }],
    };
    setDocList((prev) => [newDoc, ...prev]);
    toast.success('Document uploaded', {
      description: 'Your document is pending review.',
    });
  };

  // Card / preview actions
  const handleCardClick = (doc: Document) => {
    if (doc.type === 'pdf') {
      navigate(`/document/${doc.id}`);
    } else {
      setSelectedImage({ url: doc.thumbnail || '', title: doc.title });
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
      navigate(`/image/${previewDocument.id}`);
    }
    setPreviewDocument(null);
  };

  const handleHomeClick = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setPreviewDocument(null);
    setIsSearchOpen(false);
    handleClearFilters();
    setViewMode('all');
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
        totalCount={baseList.length}
      />

      {/* Preview Panel */}
      {previewDocument && (
        <DocumentPreviewPanel
          document={previewDocument}
          isOpen={!!previewDocument}
          onClose={() => setPreviewDocument(null)}
          onViewDocument={handleViewDocument}
          isMobile={isMobile}
        />
      )}

      {/* Main Content */}
      <main
        className="pt-20 px-4 sm:px-6 pb-28 max-w-7xl mx-auto transition-all duration-300"
        style={!isMobile && previewDocument ? { marginLeft: '360px', marginRight: '0' } : undefined}
      >
        <div className="space-y-5">
          {/* Page header */}
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-semibold text-gray-800">Document Repository</h1>
              <p className="text-gray-400 mt-0.5 text-sm">
                Upload, search, and manage academic documents.
              </p>
            </div>

            {/* View mode toggle */}
            <div className="flex gap-1 bg-gray-100 rounded-xl p-1 self-start flex-none">
              {(['all', 'mine'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setViewMode(mode)}
                  className={`px-3 sm:px-4 py-1.5 text-xs sm:text-sm rounded-lg font-medium transition-all whitespace-nowrap ${
                    viewMode === mode
                      ? 'bg-white shadow-sm text-gray-800'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {mode === 'all' ? 'All' : 'Mine'}
                </button>
              ))}
            </div>
          </div>

          {/* Stats bar */}
          <StatsBar
            documents={baseList}
            filterStatus={filterStatus}
            onStatusChange={setFilterStatus}
          />

          {/* Sort / count row */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <p className="text-xs text-gray-400">
                {hasActiveFilters
                  ? `${filteredDocuments.length} of ${baseList.length} documents`
                  : `${baseList.length} document${baseList.length !== 1 ? 's' : ''}`}
              </p>
              {hasActiveFilters && (
                <button
                  onClick={handleClearFilters}
                  className="text-xs text-blue-600 hover:underline"
                >
                  Clear filters
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              {/* Keyboard shortcut hint */}
              <button
                onClick={() => setIsSearchOpen(true)}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs text-gray-400 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors"
                title="Open search (⌘K)"
              >
                <Command className="w-3 h-3" />
                <span>K</span>
                <span className="ml-1 text-gray-300">·</span>
                <span>Search</span>
              </button>
              <ArrowUpDown className="w-3.5 h-3.5 text-gray-300" />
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

          {/* Active filter chips */}
          {hasActiveFilters && (
            <div className="flex items-center gap-2 flex-wrap -mt-1">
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
            </div>
          )}

          {/* Document Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {isLoading ? (
              Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)
            ) : filteredDocuments.length > 0 ? (
              <AnimatePresence mode="popLayout">
                {filteredDocuments.map((doc) => (
                  <motion.div
                    key={doc.id}
                    layout
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={{ duration: 0.18 }}
                  >
                    <DocumentCard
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
                  </motion.div>
                ))}
              </AnimatePresence>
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
        onSearchClick={() => setIsSearchOpen((prev) => !prev)}
        onHomeClick={handleHomeClick}
        onProfileClick={() => setIsProfileOpen(true)}
        isSearchActive={isSearchOpen || hasActiveFilters}
      />

      {/* Modals */}
      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onUpload={handleUploadSuccess}
      />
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
