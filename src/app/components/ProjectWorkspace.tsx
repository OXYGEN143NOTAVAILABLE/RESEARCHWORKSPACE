import React, { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router';
import {
  Users, FileText, CheckSquare, Link2,
  Activity, Clock, ChevronRight, LayoutGrid, Circle,
  CheckCircle2, AlertCircle, Eye, ChevronDown, FolderOpen, Inbox,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { YourPaperTab } from './YourPaperTab';
import { ResourcesTab } from './ResourcesTab';
import { TasksTab } from './TasksTab';
import { ActivityLoadState, ActivityTab } from './ActivityTab';
import { InboxTab } from './InboxTab';
import { useProjects } from '../context/ProjectsContext';
import { usePaperComments, usePaperSections, useTasks } from '../context/AppStore';
import { useProjectActivity } from '../context/useProjectActivity';
import { paperVersionLabel } from '../data/paper';
import { computeProjectProgress, displayProjectProgress } from '../utils/projectProgress';

const navTabs = [
  { key: 'overview',  label: 'Overview',   icon: LayoutGrid },
  { key: 'paper',     label: 'Your Paper', icon: FileText },
  { key: 'tasks',     label: 'Tasks',      icon: CheckSquare },
  { key: 'resources', label: 'Resources',  icon: Link2 },
  { key: 'activity',  label: 'Activity',   icon: Activity },
  { key: 'inbox',     label: 'Inbox',      icon: Inbox },
];

const statusColors: Record<string, string> = {
  Active:    'bg-green-100 text-green-700',
  Planning:  'bg-blue-100 text-blue-700',
  'On Hold': 'bg-amber-100 text-amber-700',
  Completed: 'bg-gray-100 text-gray-600',
};

const taskStatusConfig: Record<string, { icon: React.ReactNode; chip: string }> = {
  'Pending':     { icon: <Circle className="w-3.5 h-3.5 text-gray-400" />,        chip: 'bg-gray-100 text-gray-500' },
  'In Progress': { icon: <AlertCircle className="w-3.5 h-3.5 text-blue-500" />,   chip: 'bg-blue-100 text-blue-700' },
  'For Review':  { icon: <Eye className="w-3.5 h-3.5 text-amber-500" />,          chip: 'bg-amber-100 text-amber-700' },
  'Completed':   { icon: <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />, chip: 'bg-green-100 text-green-700' },
};

const activityTypeDot: Record<string, string> = {
  upload:   'bg-blue-400',
  task:     'bg-green-400',
  resource: 'bg-purple-400',
  member:   'bg-amber-400',
  status:   'bg-orange-400',
  comment:  'bg-pink-400',
};

function OverviewTab({ projectId, onTabChange, feed }: { projectId: number; onTabChange: (tab: string) => void; feed: ReturnType<typeof useProjectActivity> }) {
  const navigate = useNavigate();
  const { projects } = useProjects();

  const [sections, , sectionsStatus, retrySections] = usePaperSections(projectId);
  const [allTasks, , tasksStatus] = useTasks(projectId);
  const activity = feed.entries.slice(0, 4);

  const filledSections = sections.filter(s => s.versions.length > 0);
  const continueSection = [...filledSections].reverse()[0] ?? null;
  const continueSectionId = continueSection?.id ?? sections[0]?.id;

  const tasks = allTasks.slice(0, 3);
  const totalTasks = allTasks.length;
  const doneTasks = allTasks.filter(t => t.status === 'Completed').length;

  // Count open (unresolved) comment threads across all paper sections
  const [comments] = usePaperComments(projectId);
  const openComments = Object.values(comments).flat().filter(thread => !thread.resolved).length;

  return (
    <div className="space-y-5">
      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Sections filled', value: sectionsStatus === 'ready' ? `${filledSections.length}/${sections.length}` : '—', color: 'text-blue-600' },
          { label: 'Tasks done',      value: tasksStatus === 'ready' ? `${doneTasks}/${totalTasks}` : '—', color: 'text-green-600' },
          { label: 'Open comments',   value: String(openComments),                           color: 'text-amber-600' },
          { label: 'Team members',    value: String(projects.find(p => p.id === projectId)?.members.length ?? 0), color: 'text-indigo-600' },
        ].map(stat => (
          <div key={stat.label} className="bg-white border border-gray-200 rounded-xl p-4">
            <p className={`text-2xl font-bold leading-none ${stat.color}`}>{stat.value}</p>
            <p className="mt-1.5 text-sm font-medium text-gray-700">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Continue Working */}
      {continueSection && (
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-xl p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-white shadow-sm border border-blue-100 flex items-center justify-center flex-none">
              <Clock className="w-4 h-4 text-blue-500" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold text-blue-400 uppercase tracking-wide mb-0.5">Pick up where you left off</p>
              <p className="text-sm font-semibold text-gray-800 truncate">{continueSection.title}</p>
              <p className="text-xs text-blue-500/70">
                {continueSection.versions[0].type === 'file'
                  ? `${continueSection.versions[0].fileType} · ${paperVersionLabel(continueSection.versions[0])}`
                  : `Link · ${paperVersionLabel(continueSection.versions[0])}`
                } · {continueSection.versions[0].uploadedAt}
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate(`/project/${projectId}/paper/${continueSectionId}`)}
            className="flex-none px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shadow-sm"
          >
            Continue
          </button>
        </div>
      )}

      {/* Two-column content */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Paper sections */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-gray-100">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Your Paper</p>
            <button onClick={() => onTabChange('paper')} className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-0.5 transition-colors">
              View all <ChevronRight className="w-3 h-3" />
            </button>
          </div>
          {sectionsStatus !== 'ready' ? (
            <div className="space-y-2 px-4 py-4 text-sm text-muted-foreground">
              {sectionsStatus === 'loading' ? <p role="status">Loading sections…</p> : <>
                <p role="alert">Couldn’t load paper sections.</p>
                <button type="button" onClick={() => void retrySections().catch(() => {})} className="min-h-11 rounded-lg border border-input px-3 hover:bg-muted">Retry</button>
              </>}
            </div>
          ) : filledSections.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-xs text-gray-400">No sections uploaded yet.</p>
              <button onClick={() => onTabChange('paper')} className="mt-2 text-xs text-blue-600 hover:underline">Go to Paper tab →</button>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {filledSections.slice(0, 4).map(s => {
                const v = s.versions[0];
                return (
                  <div
                    key={s.id}
                    onClick={() => navigate(`/project/${projectId}/paper/${s.id}`)}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 cursor-pointer transition-colors group"
                  >
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-none ${v.type === 'link' ? 'bg-indigo-50' : 'bg-gray-100'}`}>
                      {v.type === 'link' ? <Link2 className="w-3.5 h-3.5 text-indigo-400" /> : <FileText className="w-3.5 h-3.5 text-gray-400" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-800 font-medium truncate group-hover:text-blue-600 transition-colors">{s.title}</p>
                      <p className="text-sm text-muted-foreground">{paperVersionLabel(v)} · {v.uploadedAt}</p>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-blue-400 flex-none transition-colors" />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Tasks */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-gray-100">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Current Tasks</p>
            <button onClick={() => onTabChange('tasks')} className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-0.5 transition-colors">
              View all <ChevronRight className="w-3 h-3" />
            </button>
          </div>
          {tasks.length === 0 ? (
            <div className="px-4 py-8 text-center"><p className="text-xs text-gray-400">No tasks yet.</p></div>
          ) : (
            <div className="divide-y divide-gray-50">
              {tasks.map(task => {
                const cfg = taskStatusConfig[task.status];
                return (
                  <div key={task.id} onClick={() => onTabChange('tasks')} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 cursor-pointer transition-colors">
                    <div className="flex-none">{cfg?.icon}</div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm truncate ${task.status === 'Completed' ? 'text-gray-400 line-through' : 'text-gray-800'}`}>{task.title}</p>
                      <p className="text-xs text-gray-400">{task.assignee.split(' ')[0]} · {task.due}</p>
                    </div>
                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full flex-none whitespace-nowrap ${cfg?.chip ?? 'bg-gray-100 text-gray-500'}`}>
                      {task.status}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Activity */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-gray-100">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Recent Activity</p>
          <button onClick={() => onTabChange('activity')} className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-0.5 transition-colors">
            View all <ChevronRight className="w-3 h-3" />
          </button>
        </div>
        <div className="divide-y divide-gray-50">
          {feed.status !== 'ready' && <div className="p-3"><ActivityLoadState {...feed} /></div>}
          {feed.status === 'ready' && !activity.length && <p className="px-4 py-5 text-sm text-muted-foreground">No recent project activity.</p>}
          {activity.map(item => (
            <div key={item.id} className="flex items-center gap-3 px-4 py-3">
              <div className={`w-1.5 h-1.5 rounded-full flex-none ${activityTypeDot[item.type] ?? 'bg-gray-300'}`} />
              <p className="text-sm text-gray-600 flex-1 min-w-0 truncate">
                <span className="font-medium text-gray-800">{item.author.split(' ')[0]}</span>
                {' '}{item.action}
                {item.detail && <span className="text-gray-500"> — {item.detail}</span>}
              </p>
              <span className="text-[10px] text-gray-400 flex-none">{item.time}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ProjectWorkspace() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { projects, updateProject, deleteProject, status, reload } = useProjects();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabFromUrl = searchParams.get('tab');
  const activeTab = navTabs.some(tab => tab.key === tabFromUrl) ? tabFromUrl : 'overview';
  const setActiveTab = (tab: string) => setSearchParams(current => {
    const next = new URLSearchParams(current);
    if (tab === 'overview') next.delete('tab');
    else next.set('tab', tab);
    return next;
  });
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);
  const lastSyncedProgress = useRef<string | null>(null);

  const projectId = Number(id) || 0;
  const project = projects.find(p => p.id === Number(id));
  const activityFeed = useProjectActivity(projectId, !!project && (activeTab === 'overview' || activeTab === 'activity'));
  const otherProjects = projects.filter(p => p.id !== project?.id);
  const [sections, , sectionsStatus] = usePaperSections(projectId);
  const [tasks, , tasksStatus] = useTasks(projectId);
  const derived = project ? computeProjectProgress({ status: project.status, imported: project.imported, sections, tasks }) : null;
  const progressReady = sectionsStatus === 'ready' && tasksStatus === 'ready';

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) setSwitcherOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setSwitcherOpen(false);
    }
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    if (!project || !derived || !progressReady) return;
    const syncKey = `${project.id}:${derived.progress}:${derived.completedTasks}/${derived.totalTasks}`;
    if (lastSyncedProgress.current === syncKey) return;
    const needsUpdate =
      derived.progress !== project.progress ||
      project.taskStats.total !== derived.totalTasks ||
      project.taskStats.completed !== derived.completedTasks;
    if (!needsUpdate) {
      lastSyncedProgress.current = syncKey;
      return;
    }
    lastSyncedProgress.current = syncKey;
    void updateProject(project.id, {
      progress: derived.progress,
      taskStats: { total: derived.totalTasks, completed: derived.completedTasks },
    }).catch(() => {
      if (lastSyncedProgress.current === syncKey) lastSyncedProgress.current = null;
    });
  }, [project, derived, progressReady, updateProject]);

  if (!project) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p role="status" className="text-gray-600 mb-4">{status === 'loading' ? 'Loading project…' : status === 'error' ? 'Project data could not be loaded.' : 'Project not found.'}</p>
          {status === 'error' && <button className="min-h-11 mr-4 text-sm text-blue-700" onClick={() => void reload().catch(() => {})}>Retry</button>}
          <button onClick={() => navigate('/projects')} className="text-sm text-blue-600 hover:underline">Back to Projects</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100dvh-3.5rem)]">
      <main className="mx-auto max-w-7xl px-4 pb-16 sm:px-8">

        {/* Compact project header */}
        <div className="flex flex-wrap items-center gap-3 pb-3 pt-6">

          {/* Breadcrumb + switcher */}
          <div className="flex items-center gap-1.5 text-sm flex-none min-w-0">
            <button
              onClick={() => navigate('/projects')}
              aria-label="Back to Projects"
              className="flex min-h-11 items-center gap-1 rounded-md px-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Projects</span>
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-gray-300" />
            <div className="relative min-w-0" ref={switcherRef}>
              <button
                onClick={() => setSwitcherOpen(p => !p)}
                  className="flex min-h-11 items-center gap-1 rounded-md text-gray-800 font-semibold hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-ring"
                  aria-expanded={switcherOpen}
              >
                <span className="truncate max-w-[160px] sm:max-w-xs">{project.title}</span>
                <ChevronDown className={`w-3.5 h-3.5 text-gray-400 flex-none transition-transform duration-150 ${switcherOpen ? 'rotate-180' : ''}`} />
              </button>
              {switcherOpen && (
                <div className="absolute left-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-xl border border-border bg-card py-1.5 shadow-lg">
                  <p className="px-3 pb-2 pt-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Switch project</p>
                  {otherProjects.map(p => {
                    return (
                      <button
                        key={p.id}
                        onClick={() => { navigate(`/project/${p.id}`); setSwitcherOpen(false); }}
                        className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted"
                      >
                        <div className="flex size-8 flex-none items-center justify-center rounded-lg bg-accent">
                          <span className="text-xs font-semibold text-accent-foreground">
                            {p.title.split(' ').slice(0, 2).map((w: string) => w[0]).join('')}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">{p.title}</p>
                          <p className="text-[10px] text-muted-foreground">{p.field} · {p.status}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Status + field */}
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full flex-none ${statusColors[project.status] ?? ''}`}>
            {project.status}
          </span>
          <span className="text-xs text-gray-400 hidden sm:block">{project.field}</span>

          <div className="flex-1" />

          {/* Progress + members */}
          <div className="flex flex-wrap items-center gap-3 flex-none">
            {(() => {
              const displayProgress = displayProjectProgress(progressReady ? { ...project, progress: derived?.progress ?? null } : project);
              const detailText = progressReady
                ? (derived?.detail ?? project.currentMilestone)
                : (project.progress == null && !project.imported ? 'Syncing…' : project.currentMilestone);
              return (
                <div className="flex flex-col items-start gap-0.5 sm:items-end">
                  {displayProgress != null ? (
                    <div className="flex items-center gap-2">
                      <div
                        role="progressbar"
                        aria-valuenow={displayProgress}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label="Project progress"
                        className="h-1.5 w-20 overflow-hidden rounded-full bg-muted"
                      >
                        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${displayProgress}%` }} />
                      </div>
                      <span className="text-sm font-medium text-muted-foreground">{displayProgress}%</span>
                    </div>
                  ) : (
                    <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                      {project.imported ? 'Imported baseline' : detailText}
                    </span>
                  )}
                  {detailText && (displayProgress != null || project.imported) && <span className="text-sm text-muted-foreground">{detailText}</span>}
                </div>
              );
            })()}
            <div className="flex -space-x-1.5">
              {project.members.slice(0, 5).map(m => (
                <div key={m.name} title={m.name} className="w-7 h-7 rounded-full bg-indigo-100 border-2 border-white flex items-center justify-center">
                  <span className="text-[9px] font-semibold text-indigo-700">{m.initials}</span>
                </div>
              ))}
            </div>
            <span className="hidden sm:flex items-center gap-1 text-xs text-gray-400">
              <Users className="w-3 h-3" />{project.members.length}
            </span>

            {/* Delete — only user-created projects (id > 1_000_000) */}
            {project.id > 1_000_000 && (
              <div className="relative">
                {deleteConfirm ? (
                  <div className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2 py-1">
                    <span className="text-xs font-medium text-red-600">Delete?</span>
                    <button
                      onClick={() => { void deleteProject(project.id).then(() => { navigate('/projects'); toast.success('Project deleted'); }).catch(() => {}); }}
                      className="min-h-8 px-1.5 text-xs font-semibold text-red-600 hover:text-red-700"
                    >Yes</button>
                    <button onClick={() => setDeleteConfirm(false)} className="min-h-8 px-1.5 text-xs text-gray-500 hover:text-gray-700">No</button>
                  </div>
                ) : (
                  <button
                    onClick={() => setDeleteConfirm(true)}
                    aria-label="Delete project"
                    title="Delete project"
                    className="grid size-11 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-500 focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="min-w-0 pb-6 pt-2">
          <p className="text-sm font-semibold text-muted-foreground">{project.field}</p>
          <h1 className="mt-1 break-words font-serif text-4xl leading-tight tracking-tight text-gray-900 sm:text-5xl">{project.title}</h1>
          {project.imported && <div className="mt-3 space-y-1 text-sm text-muted-foreground">
            <p>Imported on <time dateTime={project.imported.importedAt}>{new Date(project.imported.importedAt).toLocaleDateString()}</time>
              {project.imported.completedOn && <> · Originally completed <time dateTime={project.imported.completedOn}>{new Date(`${project.imported.completedOn}T00:00:00`).toLocaleDateString()}</time></>}
            </p>
            {project.imported.nextStep && <p className="wrap-anywhere"><span className="font-semibold text-foreground">Next step:</span> {project.imported.nextStep}</p>}
          </div>}
        </div>

        {/* Tabs bar */}
        <nav aria-label="Project sections" className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-border bg-card p-1.5 min-[440px]:grid-cols-3 xl:grid-cols-6">
            {navTabs.map(({ key, label, icon: Icon }) => (
              <Link
                key={key}
                to={key === 'overview' ? `/project/${project.id}` : `/project/${project.id}?tab=${key}`}
                aria-current={activeTab === key ? 'page' : undefined}
                className={`flex min-h-11 items-center justify-center gap-2 rounded-md px-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring ${
                  activeTab === key ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </Link>
            ))}
        </nav>

        {/* Tab content */}
        {activeTab === 'overview'  && <OverviewTab projectId={project.id} onTabChange={setActiveTab} feed={activityFeed} />}
        {activeTab === 'paper'     && <YourPaperTab projectId={project.id} />}
        {activeTab === 'resources' && <ResourcesTab key={project.id} projectId={project.id} />}
        {activeTab === 'tasks'     && <TasksTab projectId={project.id} />}
        {activeTab === 'activity'  && <ActivityTab key={project.id} {...activityFeed} />}
        {activeTab === 'inbox'     && <InboxTab projectId={project.id} />}
      </main>
    </div>
  );
}
