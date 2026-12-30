import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router';
import { Plus, FolderOpen, ChevronRight, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { CreateProjectModal } from './CreateProjectModal';
import { ProjectLoadState } from './ProjectLoadState';
import { ResearchProject } from '../data/projects';
import { useProjects } from '../context/ProjectsContext';
import { useCurrentUser } from '../context/CurrentUser';
import { displayProjectProgress, formatProjectProgress } from '../utils/projectProgress';
import { formatWorkspaceTimestamp } from '../utils/formatDate';
import { InlineMetaRow, WorkspaceEmptyState } from './ui/WorkspacePrimitives';

const statusFilters = [
  { key: '', label: 'All' },
  { key: 'Active', label: 'Active' },
  { key: 'Planning', label: 'Planning' },
  { key: 'On Hold', label: 'On Hold' },
  { key: 'Completed', label: 'Completed' },
];

const statusTone: Record<string, { dot: string; text: string }> = {
  Active:    { dot: 'bg-green-500', text: 'text-green-600' },
  Planning:  { dot: 'bg-blue-500',  text: 'text-blue-600' },
  'On Hold': { dot: 'bg-amber-500', text: 'text-amber-600' },
  Completed: { dot: 'bg-muted-foreground', text: 'text-muted-foreground' },
};

function ProjectRow({ project }: { project: ResearchProject }) {
  const progress = displayProjectProgress(project);
  const tone = statusTone[project.status] ?? { dot: 'bg-muted-foreground', text: 'text-muted-foreground' };
  return (
    <Link
      to={`/project/${project.id}`}
      className="flex min-h-16 w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/50 focus-visible:-outline-offset-2 sm:gap-4 sm:px-5"
    >
      <div className="min-w-0 flex-1">
        <p className="min-w-0 wrap-anywhere text-sm font-semibold text-foreground">
          {project.title}
        </p>
        <InlineMetaRow
          className="mt-1"
          items={[
            <span className={`inline-flex items-center gap-1.5 font-medium ${tone.text}`}>
              <span className={`size-1.5 rounded-full ${tone.dot}`} aria-hidden="true" />
              {project.status}
            </span>,
            project.field,
            formatWorkspaceTimestamp(project.lastUpdated),
          ]}
        />
      </div>

      {progress == null ? (
        <span className="hidden text-xs text-muted-foreground tabular-nums sm:block">{formatProjectProgress(project)}</span>
      ) : (
        <div className="hidden w-20 flex-none flex-col items-end gap-1 sm:flex">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} />
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">{formatProjectProgress(project)}</span>
        </div>
      )}

      {/* Members */}
      <div className="hidden flex-none -space-x-1.5 lg:flex">
        {project.members.slice(0, 4).map(m => (
          <div
            key={m.name}
            title={m.name}
            className="flex size-8 items-center justify-center rounded-full border-2 border-card bg-accent"
          >
            <span className="text-xs font-semibold text-accent-foreground">{m.initials}</span>
          </div>
        ))}
        {project.members.length > 4 && (
          <div className="flex size-8 items-center justify-center rounded-full border-2 border-card bg-muted">
            <span className="text-xs font-medium text-muted-foreground">+{project.members.length - 4}</span>
          </div>
        )}
      </div>

      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}

export function ProjectLibrary() {
  const navigate = useNavigate();
  const currentUser = useCurrentUser();

  const { projects: projectList, addProject, status, reload } = useProjects();
  const searchRef = useRef<HTMLInputElement>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'all' | 'mine'>('all');
  const [filterStatus, setFilterStatus] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (isCreateOpen || e.defaultPrevented || (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]'))) return;
      if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey)) {
        if (!searchRef.current) return;
        e.preventDefault();
        searchRef.current.focus();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isCreateOpen]);

  const baseList = useMemo(
    () => viewMode === 'mine'
      ? projectList.filter(p => p.shared || p.members.some(m => m.name === currentUser.name))
      : projectList,
    [projectList, viewMode, currentUser.name]
  );

  const fields = useMemo(() => [...new Set(projectList.map(project => project.field))].sort((a, b) => a.localeCompare(b)), [projectList]);
  const matches = useMemo(() => {
    let result = [...baseList];
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter(p =>
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.field.toLowerCase().includes(q) ||
        p.leader.name.toLowerCase().includes(q)
      );
    }
    if (filterCategory) result = result.filter(p => p.field === filterCategory);
    return result;
  }, [baseList, searchQuery, filterCategory]);

  const filteredProjects = useMemo(() => {
    const result = filterStatus ? matches.filter(p => p.status === filterStatus) : [...matches];
    result.sort((a, b) => {
      if (sortBy === 'newest') return b.id - a.id;
      if (sortBy === 'oldest') return a.id - b.id;
      if (sortBy === 'az') return a.title.localeCompare(b.title);
      if (sortBy === 'za') return b.title.localeCompare(a.title);
      if (sortBy === 'progress') return (displayProjectProgress(b) ?? -1) - (displayProjectProgress(a) ?? -1);
      return 0;
    });
    return result;
  }, [matches, filterStatus, sortBy]);

  const counts = useMemo(() => ({
    '': matches.length,
    Active: matches.filter(p => p.status === 'Active').length,
    Planning: matches.filter(p => p.status === 'Planning').length,
    'On Hold': matches.filter(p => p.status === 'On Hold').length,
    Completed: matches.filter(p => p.status === 'Completed').length,
  }), [matches]);

  const hasActiveFilters = !!(searchQuery.trim() || filterStatus || filterCategory || viewMode === 'mine');

  const handleClearFilters = () => {
    setSearchQuery('');
    setFilterStatus('');
    setFilterCategory('');
    setViewMode('all');
    searchRef.current?.focus();
  };

  const handleProjectCreated = async (data: { title: string; description: string; field: string }) => {
    const newProject = await addProject(data, { name: currentUser.name, initials: currentUser.initials });
    toast.success('Project created', { description: `"${newProject.title}" is ready.` });
    navigate(`/project/${newProject.id}`);
  };

  return (
    <div className="min-h-[calc(100dvh-3.5rem)]">
      <main className="mx-auto max-w-7xl space-y-5 px-4 py-7 sm:px-8 sm:py-10">

        {/* Page header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-muted-foreground">Workspace</p>
            <h1 className="mt-1.5 font-serif text-3xl leading-tight tracking-tight text-foreground text-balance sm:text-4xl">Research projects</h1>
            <p className="mt-2 text-sm text-muted-foreground">Find a project or create one to start organizing your research.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(projectList.length > 0 || status === 'error') && <Link to="/projects/import" className="inline-flex min-h-11 items-center rounded-lg border border-input bg-card px-4 text-sm font-semibold hover:bg-muted">Import research</Link>}
            {/* View toggle */}
            {status === 'ready' && projectList.length > 0 && <div role="group" aria-label="Project ownership" className="flex gap-1 rounded-xl bg-muted p-1">
              {(['all', 'mine'] as const).map(mode => (
                <button
                  key={mode}
                  onClick={() => setViewMode(mode)}
                  aria-pressed={viewMode === mode}
                  className={`min-h-11 whitespace-nowrap rounded-lg px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring ${
                    viewMode === mode ? 'bg-card font-semibold text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {mode === 'all' ? 'All projects' : 'Mine'}
                </button>
              ))}
            </div>}
            {status === 'ready' && projectList.length > 0 && <button
              onClick={() => setIsCreateOpen(true)}
              className="flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:brightness-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <Plus className="size-4" /> New project
            </button>}
          </div>
        </div>

        {status === 'ready' && projectList.length > 0 && <section aria-label="Find projects" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 sm:p-4">
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,auto)_minmax(0,auto)]">
          <div className="relative min-w-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              aria-label="Search projects"
              ref={searchRef}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search projects…"
              className="min-h-11 w-full rounded-lg border border-input bg-input-background py-2 pl-9 pr-12 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-search-cancel-button]:hidden"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => { setSearchQuery(''); searchRef.current?.focus(); }}
                aria-label="Clear search"
                className="absolute right-0 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <select aria-label="Research field" value={filterCategory} onChange={event => setFilterCategory(event.target.value)}
            className="min-h-11 min-w-0 max-w-full rounded-lg border border-input bg-input-background px-2 text-sm text-foreground sm:max-w-48">
            <option value="">All fields</option>
            {fields.map(field => <option key={field} value={field}>{field}</option>)}
          </select>
            <select
              aria-label="Sort projects"
              value={sortBy}
              onChange={e => setSortBy(e.target.value)}
              className="min-h-11 min-w-0 cursor-pointer rounded-lg border border-input bg-input-background px-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring sm:px-3"
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="az">A → Z</option>
              <option value="za">Z → A</option>
              <option value="progress">Progress</option>
            </select>
        </div>

        <div role="group" aria-label="Project status" className="flex flex-wrap gap-2">
          {statusFilters.map(({ key, label }) => {
            const isActive = filterStatus === key;
            return (
              <button
                key={label}
                onClick={() => setFilterStatus(isActive ? '' : key)}
                aria-pressed={isActive}
                className={`flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-sm ${
                  isActive ? 'border-ring bg-accent font-semibold text-accent-foreground' : 'border-border bg-card font-medium text-foreground hover:bg-muted'
                }`}
              >
                {label} <span className="text-xs font-semibold">{counts[key as keyof typeof counts]}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
          <p role="status" className="text-xs text-muted-foreground tabular-nums">
            {hasActiveFilters
              ? `${filteredProjects.length} of ${projectList.length} projects`
              : `${baseList.length} project${baseList.length !== 1 ? 's' : ''}`}
          </p>
          {hasActiveFilters && filteredProjects.length > 0 && (
            <button onClick={handleClearFilters} className="min-h-11 rounded-md px-2 text-sm font-medium text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring">
              Clear filters
            </button>
          )}
        </div>
        </section>}

        {/* Project list */}
        {status !== 'ready' ? (
          <ProjectLoadState loading={status === 'loading'} onRetry={() => void reload().catch(() => {})} />
        ) : filteredProjects.length > 0 ? (
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="divide-y divide-border">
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
                    <ProjectRow project={project} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        ) : (
          <WorkspaceEmptyState
            icon={<FolderOpen className="size-5" />}
            title={projectList.length ? 'No matching projects' : 'No projects yet'}
            description={
              searchQuery
                ? `No results for "${searchQuery}".`
                : hasActiveFilters
                  ? 'No projects match the current filters.'
                  : 'Create a project to organize tasks, sources, and chapter drafts together.'
            }
            action={
              (hasActiveFilters || !projectList.length) ? (
                <button
                  type="button"
                  onClick={hasActiveFilters ? handleClearFilters : () => setIsCreateOpen(true)}
                  className={`min-h-11 rounded-lg px-4 text-sm font-semibold ${
                    hasActiveFilters
                      ? 'border border-border bg-card text-foreground hover:bg-muted'
                      : 'bg-primary text-primary-foreground hover:opacity-90'
                  }`}
                >
                  {hasActiveFilters ? 'Clear all filters' : 'Create project'}
                </button>
              ) : undefined
            }
            secondaryAction={
              !projectList.length ? (
                <Link
                  to="/projects/import"
                  className="inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted"
                >
                  Bring in existing research
                </Link>
              ) : undefined
            }
          />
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
