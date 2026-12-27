import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { ArrowUpDown, Command, Plus, FolderOpen, ChevronRight, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { CreateProjectModal } from './CreateProjectModal';
import { SearchPanel } from './SearchPanel';
import { ProjectSkeletonCard } from './ProjectSkeletonCard';
import { ResearchProject } from '../data/projects';
import { useProjects } from '../context/ProjectsContext';
import { useCurrentUser } from '../context/CurrentUser';

const statusFilters = [
  { key: '',          label: 'All',       active: 'bg-gray-800 text-white',   inactive: 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50' },
  { key: 'Active',    label: 'Active',    active: 'bg-green-600 text-white',  inactive: 'bg-white text-gray-700 border border-gray-200 hover:bg-green-50' },
  { key: 'Planning',  label: 'Planning',  active: 'bg-blue-600 text-white',   inactive: 'bg-white text-gray-700 border border-gray-200 hover:bg-blue-50' },
  { key: 'On Hold',   label: 'On Hold',   active: 'bg-amber-500 text-white',  inactive: 'bg-white text-gray-700 border border-gray-200 hover:bg-amber-50' },
  { key: 'Completed', label: 'Completed', active: 'bg-gray-500 text-white',   inactive: 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-100' },
];

const statusColors: Record<string, string> = {
  Active:    'bg-green-100 text-green-700',
  Planning:  'bg-blue-100 text-blue-700',
  'On Hold': 'bg-amber-100 text-amber-700',
  Completed: 'bg-gray-100 text-gray-600',
};

const fieldGradient: Record<string, string> = {
  'Computer Science':      'from-blue-500 to-indigo-600',
  'Biology':               'from-emerald-500 to-green-600',
  'Psychology':            'from-purple-500 to-violet-600',
  'Engineering':           'from-orange-500 to-amber-600',
  'Environmental Science': 'from-teal-500 to-cyan-600',
  'Education':             'from-rose-400 to-pink-500',
};

function ProjectRow({ project, onClick }: { project: ResearchProject; onClick: () => void }) {
  const grad = fieldGradient[project.field] ?? 'from-gray-400 to-gray-600';
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-4 px-5 py-4 hover:bg-gray-50 transition-colors group text-left"
    >
      {/* Field accent line */}
      <div className={`w-0.5 h-10 rounded-full bg-gradient-to-b ${grad} flex-none`} />

      {/* Title + meta */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
          <p className="text-sm font-semibold text-gray-800 group-hover:text-blue-600 transition-colors truncate">
            {project.title}
          </p>
          <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full flex-none ${statusColors[project.status] ?? ''}`}>
            {project.status}
          </span>
        </div>
        <p className="text-xs text-gray-400 truncate">{project.field} · {project.lastUpdated}</p>
      </div>

      {/* Progress */}
      <div className="hidden sm:flex flex-col items-end gap-1 flex-none w-20">
        <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
          <div className={`h-full bg-gradient-to-r ${grad} rounded-full transition-all`} style={{ width: `${project.progress}%` }} />
        </div>
        <span className="text-[10px] text-gray-400">{project.progress}%</span>
      </div>

      {/* Members */}
      <div className="flex -space-x-1.5 flex-none">
        {project.members.slice(0, 4).map(m => (
          <div
            key={m.name}
            title={m.name}
            className="w-6 h-6 rounded-full bg-indigo-100 border-2 border-white flex items-center justify-center"
          >
            <span className="text-[8px] font-semibold text-indigo-700">{m.initials}</span>
          </div>
        ))}
        {project.members.length > 4 && (
          <div className="w-6 h-6 rounded-full bg-gray-100 border-2 border-white flex items-center justify-center">
            <span className="text-[8px] font-medium text-gray-500">+{project.members.length - 4}</span>
          </div>
        )}
      </div>

      <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-blue-400 flex-none transition-colors" />
    </button>
  );
}

export function ProjectLibrary() {
  const navigate = useNavigate();
  const currentUser = useCurrentUser();

  const { projects: projectList, addProject, status, reload } = useProjects();
  const isLoading = status === 'loading';

  const [isSearchOpen, setIsSearchOpen] = useState(false);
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
      ? projectList.filter(p => p.members.some(m => m.name === currentUser.name))
      : projectList,
    [projectList, viewMode, currentUser.name]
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

  const handleProjectCreated = async (data: { title: string; description: string; field: string }) => {
    const newProject = await addProject(data, { name: currentUser.name, initials: currentUser.initials });
    toast.success('Project created', { description: `"${newProject.title}" is ready.` });
    navigate(`/project/${newProject.id}`);
  };

  return (
    <div className="min-h-[calc(100dvh-3.5rem)]">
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

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-7 sm:px-8 sm:py-10">

        {/* Page header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#496658] dark:text-[#b7d1bf]">Workspace</p>
            <h1 className="mt-2 font-serif text-4xl leading-tight tracking-tight text-gray-900 sm:text-5xl">Research projects</h1>
            <p className="mt-2 text-sm text-gray-700">Find a project or create one to start organizing your research.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* View toggle */}
            <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
              {(['all', 'mine'] as const).map(mode => (
                <button
                  key={mode}
                  onClick={() => setViewMode(mode)}
                  aria-pressed={viewMode === mode}
                  className={`min-h-11 whitespace-nowrap rounded-lg px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-[#56846f] ${
                    viewMode === mode ? 'bg-white shadow-sm text-gray-900' : 'text-gray-700 hover:text-gray-900'
                  }`}
                >
                  {mode === 'all' ? 'All' : 'Mine'}
                </button>
              ))}
            </div>
            <button
              onClick={() => setIsCreateOpen(true)}
              className="flex min-h-11 items-center gap-2 rounded-lg bg-[#285648] px-4 text-sm font-semibold text-white hover:bg-[#183832] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#56846f]"
            >
              <Plus className="size-4" /> New project
            </button>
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
                aria-pressed={isActive}
                className={`flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#56846f] ${isActive ? active : inactive}`}
              >
                {label}
                <span className="text-xs font-semibold">
                  {counts[key as keyof typeof counts]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search + sort row */}
        <div className="flex items-center gap-3">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              type="search" aria-label="Search projects"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search projects…"
              className="min-h-11 w-full rounded-lg border border-[#a8b7ad] bg-white py-2 pl-9 pr-12 text-sm text-gray-900 placeholder:text-gray-700 focus-visible:outline-2 focus-visible:outline-[#56846f] [&::-webkit-search-cancel-button]:hidden"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} aria-label="Clear search" className="absolute right-0 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-md text-gray-700 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-[#56846f]">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            onClick={() => setIsSearchOpen(true)}
            className="hidden min-h-11 flex-none items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-700 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-[#56846f] sm:flex"
            title="Advanced search (⌘K)"
          >
            <Command className="w-3 h-3" /><span>K</span>
          </button>
          <div className="flex items-center gap-1.5 flex-none">
            <ArrowUpDown className="w-3.5 h-3.5 text-gray-300" />
            <select
              aria-label="Sort projects"
              value={sortBy}
              onChange={e => setSortBy(e.target.value)}
              className="min-h-11 cursor-pointer rounded-lg border border-[#a8b7ad] bg-white px-2 text-sm text-gray-700 focus-visible:outline-2 focus-visible:outline-[#56846f] sm:px-3"
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="az">A → Z</option>
              <option value="za">Z → A</option>
              <option value="progress">Progress</option>
            </select>
          </div>
        </div>

        {/* Count + clear */}
        <div className="flex items-center gap-2">
          <p role="status" className="text-sm text-gray-700">
            {hasActiveFilters
              ? `${filteredProjects.length} of ${baseList.length} projects`
              : `${baseList.length} project${baseList.length !== 1 ? 's' : ''}`}
          </p>
          {hasActiveFilters && (
            <button onClick={handleClearFilters} className="min-h-11 rounded-md px-2 text-sm font-medium text-gray-800 hover:underline focus-visible:outline-2 focus-visible:outline-[#56846f]">
              Clear filters
            </button>
          )}
        </div>

        {/* Project list */}
        {isLoading ? (
          <div role="status" aria-label="Loading projects" className="divide-y divide-gray-50 overflow-hidden rounded-xl border border-gray-200 bg-white">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4 motion-safe:animate-pulse">
                <div className="w-0.5 h-10 bg-gray-200 rounded-full" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 bg-gray-200 rounded w-48" />
                  <div className="h-2.5 bg-gray-100 rounded w-32" />
                </div>
                <div className="w-20 h-1.5 bg-gray-100 rounded-full hidden sm:block" />
                <div className="flex gap-1">
                  {[0,1,2].map(j => <div key={j} className="w-6 h-6 rounded-full bg-gray-100" />)}
                </div>
              </div>
            ))}
          </div>
        ) : status === 'error' ? (
          <section className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-gray-900">Couldn’t load projects</h2>
            <button onClick={() => void reload().catch(() => toast.error('Projects could not be loaded.'))} className="mt-3 min-h-11 rounded-lg border border-[#a8b7ad] px-4 text-sm font-semibold text-gray-800 focus-visible:outline-2 focus-visible:outline-[#56846f]">Try again</button>
          </section>
        ) : filteredProjects.length > 0 ? (
          <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
            <div className="divide-y divide-gray-50">
              <AnimatePresence mode="popLayout">
                {filteredProjects.map(project => (
                  <motion.div
                    key={project.id}
                    layout
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                  >
                    <ProjectRow
                      project={project}
                      onClick={() => navigate(`/project/${project.id}`)}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-start rounded-xl border border-gray-200 bg-white p-6 sm:p-9">
            <div className="w-12 h-12 rounded-2xl bg-gray-100 flex items-center justify-center mb-4">
              <FolderOpen className="size-5 text-[#44695a] dark:text-[#b7d1bf]" />
            </div>
            <h2 className="mb-1 text-lg font-semibold text-gray-900">{projectList.length ? 'No matching projects' : 'No projects yet'}</h2>
            <p className="mb-4 max-w-sm break-words text-sm text-gray-700">
              {searchQuery
                ? `No results for "${searchQuery}".`
                : hasActiveFilters ? 'No projects match the current filters.' : 'Create a project to organize tasks, sources, and drafts together.'}
            </p>
            {(hasActiveFilters || !projectList.length) && (
              <button
                onClick={hasActiveFilters ? handleClearFilters : () => setIsCreateOpen(true)}
                className="min-h-11 rounded-lg border border-[#a8b7ad] px-4 text-sm font-semibold text-gray-800 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-[#56846f]"
              >
                {hasActiveFilters ? 'Clear all filters' : 'Create project'}
              </button>
            )}
          </div>
        )}
      </main>

      <CreateProjectModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreate={handleProjectCreated}
      />
    </div>
  );
}
