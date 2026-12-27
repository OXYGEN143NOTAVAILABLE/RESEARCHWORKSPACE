import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { ArrowUpDown, Command, Plus, FolderOpen } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { TopNav } from './TopNav';
import { RadialActionButton } from './RadialActionButton';
import { ProfileModal } from './ProfileModal';
import { CreateProjectModal } from './CreateProjectModal';
import { SearchPanel } from './SearchPanel';
import { ProjectCard } from './ProjectCard';
import { ProjectSkeletonCard } from './ProjectSkeletonCard';
import { projects as initialProjects, ResearchProject, MY_STUDENT } from '../data/projects';

const statusFilters = [
  { key: '',          label: 'All',       active: 'bg-gray-800 text-white',   inactive: 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50' },
  { key: 'Active',    label: 'Active',    active: 'bg-green-600 text-white',  inactive: 'bg-white text-gray-700 border border-gray-200 hover:bg-green-50' },
  { key: 'Planning',  label: 'Planning',  active: 'bg-blue-600 text-white',   inactive: 'bg-white text-gray-700 border border-gray-200 hover:bg-blue-50' },
  { key: 'On Hold',   label: 'On Hold',   active: 'bg-amber-500 text-white',  inactive: 'bg-white text-gray-700 border border-gray-200 hover:bg-amber-50' },
  { key: 'Completed', label: 'Completed', active: 'bg-gray-500 text-white',   inactive: 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-100' },
];

export function ProjectLibrary() {
  const navigate = useNavigate();

  const [projectList, setProjectList] = useState<ResearchProject[]>(initialProjects);
  const [isLoading, setIsLoading] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setIsLoading(false), 700);
    return () => clearTimeout(t);
  }, []);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'all' | 'mine'>('all');
  const [filterStatus, setFilterStatus] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen(p => !p);
      }
      if (
        e.key === '/' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const baseList = useMemo(
    () => viewMode === 'mine'
      ? projectList.filter(p => p.members.some(m => m.name === MY_STUDENT.name))
      : projectList,
    [projectList, viewMode]
  );

  const filteredProjects = useMemo(() => {
    let result = [...baseList];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(p =>
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.field.toLowerCase().includes(q) ||
        p.leader.name.toLowerCase().includes(q)
      );
    }
    if (filterStatus) result = result.filter(p => p.status === filterStatus);
    if (filterCategory) result = result.filter(p => p.field === filterCategory);
    result.sort((a, b) => {
      if (sortBy === 'newest') return b.id - a.id;
      if (sortBy === 'oldest') return a.id - b.id;
      if (sortBy === 'az') return a.title.localeCompare(b.title);
      if (sortBy === 'za') return b.title.localeCompare(a.title);
      if (sortBy === 'progress') return b.progress - a.progress;
      return 0;
    });
    return result;
  }, [baseList, searchQuery, filterStatus, filterCategory, sortBy]);

  const counts = useMemo(() => ({
    '': baseList.length,
    Active: baseList.filter(p => p.status === 'Active').length,
    Planning: baseList.filter(p => p.status === 'Planning').length,
    'On Hold': baseList.filter(p => p.status === 'On Hold').length,
    Completed: baseList.filter(p => p.status === 'Completed').length,
  }), [baseList]);

  const hasActiveFilters = !!(searchQuery || filterStatus || filterCategory);

  const handleClearFilters = () => {
    setSearchQuery('');
    setFilterStatus('');
    setFilterCategory('');
  };

  const handleCreateProject = () => setIsCreateOpen(true);

  const handleProjectCreated = (data: { title: string; description: string; field: string; members: string[] }) => {
    const newProject: ResearchProject = {
      id: Date.now(),
      title: data.title,
      description: data.description || 'No description provided.',
      field: data.field,
      status: 'Planning',
      progress: 0,
      members: [MY_STUDENT],
      leader: MY_STUDENT,
      lastUpdated: 'Just now',
      createdDate: new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
      currentMilestone: 'Research Proposal',
      taskStats: { total: 0, completed: 0 },
    };
    setProjectList(prev => [newProject, ...prev]);
    toast.success('Project created', { description: `"${data.title}" is ready.` });
  };

  const handleHomeClick = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setIsSearchOpen(false);
    handleClearFilters();
    setViewMode('all');
  };

  const fields = [...new Set(projectList.map(p => p.field))].sort();

  return (
    <div className="min-h-screen bg-gray-50">
      <TopNav onProfileClick={() => setIsProfileOpen(true)} />

      <SearchPanel
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filterCategory={filterCategory}
        onCategoryChange={setFilterCategory}
        filterStatus={filterStatus}
        onStatusChange={setFilterStatus}
        resultCount={filteredProjects.length}
        totalCount={baseList.length}
      />

      <main className="pt-20 px-4 sm:px-6 pb-28 max-w-7xl mx-auto">
        <div className="space-y-5">

          {/* Page header */}
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-semibold text-gray-800">Research Projects</h1>
              <p className="text-gray-400 mt-0.5 text-sm">Organize, collaborate, and track your research.</p>
            </div>

            {/* View toggle */}
            <div className="flex gap-1 bg-gray-100 rounded-xl p-1 self-start flex-none">
              {(['all', 'mine'] as const).map(mode => (
                <button
                  key={mode}
                  onClick={() => setViewMode(mode)}
                  className={`px-3 sm:px-4 py-1.5 text-xs sm:text-sm rounded-lg font-medium transition-all whitespace-nowrap ${
                    viewMode === mode ? 'bg-white shadow-sm text-gray-800' : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {mode === 'all' ? 'All' : 'Mine'}
                </button>
              ))}
            </div>
          </div>

          {/* Status filter chips */}
          <div className="flex gap-2 flex-wrap">
            {statusFilters.map(({ key, label, active, inactive }) => {
              const isActive = filterStatus === key;
              return (
                <button
                  key={label}
                  onClick={() => setFilterStatus(isActive && key !== '' ? '' : key)}
                  className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-medium transition-all shadow-sm whitespace-nowrap ${isActive ? active : inactive}`}
                >
                  <span>{label}</span>
                  <span className={`text-xs font-semibold ${isActive ? 'opacity-80' : 'text-gray-400'}`}>
                    {counts[key as keyof typeof counts]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Sort / count row */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <p className="text-xs text-gray-400">
                {hasActiveFilters
                  ? `${filteredProjects.length} of ${baseList.length} projects`
                  : `${baseList.length} project${baseList.length !== 1 ? 's' : ''}`}
              </p>
              {hasActiveFilters && (
                <button onClick={handleClearFilters} className="text-xs text-blue-600 hover:underline">
                  Clear filters
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsSearchOpen(true)}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs text-gray-400 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors"
              >
                <Command className="w-3 h-3" />
                <span>K</span>
                <span className="ml-1 text-gray-300">·</span>
                <span>Search</span>
              </button>
              <ArrowUpDown className="w-3.5 h-3.5 text-gray-300" />
              <select
                value={sortBy}
                onChange={e => setSortBy(e.target.value)}
                className="text-xs bg-white border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-700 cursor-pointer"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="az">A → Z</option>
                <option value="za">Z → A</option>
                <option value="progress">By progress</option>
              </select>
            </div>
          </div>

          {/* Project grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {isLoading ? (
              Array.from({ length: 6 }).map((_, i) => <ProjectSkeletonCard key={i} />)
            ) : filteredProjects.length > 0 ? (
              <AnimatePresence mode="popLayout">
                {filteredProjects.map(project => (
                  <motion.div
                    key={project.id}
                    layout
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={{ duration: 0.18 }}
                  >
                    <ProjectCard
                      project={project}
                      onClick={() => navigate(`/project/${project.id}`)}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            ) : (
              <div className="col-span-full flex flex-col items-center justify-center py-20 text-center">
                <div className="w-16 h-16 rounded-2xl bg-gray-100 flex items-center justify-center mb-5">
                  <FolderOpen className="w-8 h-8 text-gray-400" />
                </div>
                <h3 className="font-semibold text-gray-700 mb-1.5">No projects found</h3>
                <p className="text-sm text-gray-400 mb-6 max-w-xs">
                  {searchQuery
                    ? `No results for "${searchQuery}". Try different keywords.`
                    : 'No projects match the current filters.'}
                </p>
                {hasActiveFilters && (
                  <button
                    onClick={handleClearFilters}
                    className="px-4 py-2 text-sm text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors"
                  >
                    Clear all filters
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      <RadialActionButton
        onUploadClick={handleCreateProject}
        onSearchClick={() => setIsSearchOpen(p => !p)}
        onHomeClick={handleHomeClick}
        onProfileClick={() => setIsProfileOpen(true)}
        isSearchActive={isSearchOpen || hasActiveFilters}
      />

      <ProfileModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
      <CreateProjectModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreate={handleProjectCreated}
      />
    </div>
  );
}
