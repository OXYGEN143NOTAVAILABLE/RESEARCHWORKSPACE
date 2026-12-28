import React, { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router';
import {
  Users, FileText, CheckSquare, Link2,
  Activity, ChevronRight, LayoutGrid, ChevronDown, FolderOpen, Inbox,
  Trash2, ArrowRight, MessageSquare,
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
import { ProjectTeam } from './PaperTeamActions';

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

const overviewFocus = 'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring';
const overviewRow = `flex min-h-11 items-center gap-3 px-4 py-3 hover:bg-muted sm:px-5 ${overviewFocus}`;

function OverviewPanel({ id, title, description, to, linkLabel, children }: {
  id: string;
  title: string;
  description: string;
  to: string;
  linkLabel: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="min-w-0 rounded-xl border border-border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h2 id={id} className="text-base font-semibold text-foreground">{title}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
        </div>
        <Link to={to} className={`inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm font-semibold text-primary hover:bg-accent ${overviewFocus}`}>
          {linkLabel} <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
        </Link>
      </header>
      {children}
    </section>
  );
}

function OverviewListState({ status, label, empty, retry }: {
  status: 'loading' | 'error' | 'ready';
  label: string;
  empty: string;
  retry: () => Promise<unknown>;
}) {
  return (
    <div className="space-y-2 px-4 py-5 text-sm text-muted-foreground sm:px-5">
      {status === 'loading' ? <p role="status">Loading {label}…</p> : status === 'error' ? (
        <>
          <p role="alert">Couldn’t load {label}.</p>
          <button type="button" onClick={() => void retry().catch(() => {})} className={`min-h-11 rounded-md border border-border px-3 font-semibold text-foreground hover:bg-muted ${overviewFocus}`}>Retry {label}</button>
        </>
      ) : <p>{empty}</p>}
    </div>
  );
}

function OverviewTab({ projectId, memberCount, feed }: { projectId: number; memberCount: number; feed: ReturnType<typeof useProjectActivity> }) {
  const base = `/project/${projectId}`;
  const paperUrl = `${base}?tab=paper`;
  const tasksUrl = `${base}?tab=tasks`;
  const sectionUrl = (id: string) => `${base}/paper/${encodeURIComponent(id)}`;
  const [sections, , sectionsStatus, retrySections] = usePaperSections(projectId);
  const [allTasks, , tasksStatus, retryTasks] = useTasks(projectId);
  const [comments, , commentsStatus, retryComments] = usePaperComments(projectId);
  const activity = feed.entries.slice(0, 4);
  const recentSections = sections.flatMap(section => {
    const version = section.versions[0];
    return version ? [{ section, version }] : [];
  }).sort((a, b) => (Date.parse(b.version.uploadedAt) || 0) - (Date.parse(a.version.uploadedAt) || 0));
  const latest = sectionsStatus === 'ready' ? recentSections[0] : undefined;
  const openTasks = allTasks.filter(task => task.status !== 'Completed');
  const openComments = Object.values(comments).flat().filter(thread => !thread.resolved).length;
  const stats = [
    { label: 'Sections with versions', value: `${recentSections.length} / ${sections.length}`, status: sectionsStatus, icon: FileText },
    { label: 'Tasks completed', value: `${allTasks.length - openTasks.length} / ${allTasks.length}`, status: tasksStatus, icon: CheckSquare },
    { label: 'Open comments', value: String(openComments), status: commentsStatus, icon: MessageSquare },
    { label: 'Team members', value: String(memberCount), status: 'ready', icon: Users },
  ];

  return (
    <div className="@container space-y-6">
      <section aria-labelledby="overview-resume" className="flex flex-col gap-4 rounded-xl border border-border bg-accent p-4 text-accent-foreground sm:p-6 @min-[32rem]:flex-row @min-[32rem]:items-center @min-[32rem]:justify-between">
        <div className="flex min-w-0 items-start gap-3 sm:gap-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-border bg-card text-primary">
            <FileText className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold">{latest ? 'Latest paper update' : 'Paper workspace'}</p>
            <h2 id="overview-resume" className="mt-1 wrap-anywhere font-serif text-2xl leading-tight">
              {latest ? latest.section.title : sectionsStatus === 'ready' ? 'Start with your paper' : 'Your Paper'}
            </h2>
            <p className="mt-2 wrap-anywhere text-sm leading-relaxed">
              {latest
                ? `${paperVersionLabel(latest.version)} · ${latest.version.uploadedAt}`
                : sectionsStatus === 'ready'
                  ? 'Upload a draft or link a document to get started.'
                  : 'Open the workspace to view and manage your paper.'}
            </p>
          </div>
        </div>
        <Link to={latest ? sectionUrl(latest.section.id) : paperUrl} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          {latest ? 'Continue reading' : 'Open Your Paper'} <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </section>

      <section aria-labelledby="overview-summary">
        <h2 id="overview-summary" className="mb-3 text-base font-semibold text-foreground">At a glance</h2>
        <dl className="grid grid-cols-2 gap-px rounded-xl border border-border bg-border @min-[44rem]:grid-cols-4">
          {stats.map(({ label, value, status, icon: Icon }, index) => (
            <div key={label} className={`min-w-0 bg-card p-3 sm:p-4 ${['rounded-tl-xl', 'rounded-tr-xl @min-[44rem]:rounded-tr-none', 'rounded-bl-xl @min-[44rem]:rounded-bl-none', 'rounded-br-xl @min-[44rem]:rounded-tr-xl'][index]}`}>
              <dt className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                <Icon className="size-4 shrink-0" aria-hidden="true" /> {label}
              </dt>
              <dd className="mt-2 font-semibold tabular-nums text-foreground">
                {status === 'ready' ? <span className="text-2xl leading-none">{value}</span> : <span className="text-sm text-muted-foreground">{status === 'loading' ? 'Loading…' : 'Unavailable'}</span>}
              </dd>
              {label === 'Open comments' && status === 'error' && (
                <button type="button" onClick={() => void retryComments().catch(() => {})} className={`min-h-11 rounded-md px-1 text-sm font-semibold text-primary hover:underline ${overviewFocus}`}>Retry comments</button>
              )}
            </div>
          ))}
        </dl>
      </section>

      <div className="grid items-start gap-4 @min-[44rem]:grid-cols-2">
        <OverviewPanel id="overview-paper" title="Paper sections" description="Most recently updated" to={paperUrl} linkLabel="View paper">
          {sectionsStatus !== 'ready' || recentSections.length === 0 ? (
            <OverviewListState status={sectionsStatus} label="paper sections" empty="No versions added yet." retry={retrySections} />
          ) : (
            <ul className="divide-y divide-border">
              {recentSections.slice(0, 4).map(({ section, version }) => (
                <li key={section.id}>
                  <Link to={sectionUrl(section.id)} className={`${overviewRow} rounded-md`}>
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-primary">
                      {version.type === 'link' ? <Link2 className="size-4" aria-hidden="true" /> : <FileText className="size-4" aria-hidden="true" />}
                    </span>
                    <span className="min-w-0 flex-1 wrap-anywhere text-sm">
                      <span className="block font-semibold text-foreground">{section.title}</span>
                      <span className="mt-0.5 block text-muted-foreground">{paperVersionLabel(version)} · {version.uploadedAt}</span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </OverviewPanel>

        <OverviewPanel id="overview-tasks" title="Open tasks" description="Pending, in progress, or for review" to={tasksUrl} linkLabel="View tasks">
          {tasksStatus !== 'ready' || openTasks.length === 0 ? (
            <OverviewListState status={tasksStatus} label="tasks" empty={allTasks.length ? 'All tasks are complete.' : 'No tasks added yet.'} retry={retryTasks} />
          ) : (
            <ul className="divide-y divide-border">
              {openTasks.slice(0, 4).map(task => (
                <li key={task.id} className="flex flex-wrap items-start gap-x-3 gap-y-2 px-4 py-3 sm:px-5">
                  <div className="min-w-0 flex-[1_1_10rem] wrap-anywhere text-sm">
                    <p className="font-semibold text-foreground">{task.title}</p>
                    <p className="mt-0.5 text-muted-foreground">{task.assignee || 'Unassigned'}{task.due && ` · ${task.due}`}</p>
                  </div>
                  <span className="rounded-full bg-accent px-2 py-1 text-xs font-semibold text-accent-foreground">{task.status}</span>
                </li>
              ))}
            </ul>
          )}
        </OverviewPanel>
      </div>

      <OverviewPanel id="overview-activity" title="Recent activity" description="Latest changes in this project" to={`${base}?tab=activity`} linkLabel="View activity">
        {feed.status !== 'ready' ? (
          <div className="px-4 py-3 sm:px-5"><ActivityLoadState {...feed} /></div>
        ) : !activity.length ? (
          <p className="px-4 py-5 text-sm text-muted-foreground sm:px-5">No recent project activity.</p>
        ) : (
          <ul className="divide-y divide-border">
            {activity.map(item => (
              <li key={item.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-3 text-sm sm:px-5">
                <p className="min-w-0 flex-[1_1_14rem] wrap-anywhere text-foreground">
                  <span className="font-semibold">{item.author}</span> {item.action}
                  {item.detail && <span className="text-muted-foreground"> — {item.detail}</span>}
                </p>
                <span className="wrap-anywhere text-muted-foreground">{item.timestamp || item.time}</span>
              </li>
            ))}
          </ul>
        )}
      </OverviewPanel>
    </div>
  );
}

export function ProjectWorkspace() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { projects, updateProject, addProjectMember, deleteProject, status, reload } = useProjects();
  const [searchParams] = useSearchParams();
  const tabFromUrl = searchParams.get('tab');
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);
  const lastSyncedProgress = useRef<string | null>(null);

  const projectId = Number(id) || 0;
  const project = projects.find(p => p.id === Number(id));
  const availableTabs = project?.shared ? navTabs.filter(tab => tab.key !== 'resources' && tab.key !== 'inbox') : navTabs;
  const activeTab = availableTabs.some(tab => tab.key === tabFromUrl) ? tabFromUrl : 'overview';
  const activityFeed = useProjectActivity(projectId, !!project && (activeTab === 'overview' || activeTab === 'activity'));
  const otherProjects = projects.filter(p => p.id !== project?.id);
  const [sections, , sectionsStatus] = usePaperSections(project?.id ?? 0);
  const [tasks, , tasksStatus] = useTasks(project?.id ?? 0);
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
    if (!project || project.shared || !derived || !progressReady) return;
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
            <ProjectTeam key={project.id} project={project} onAdd={member => addProjectMember(project.id, member)} />

            {/* Delete — only user-created projects (id > 1_000_000) */}
            {!project.shared && project.id > 1_000_000 && (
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
            {availableTabs.map(({ key, label, icon: Icon }) => (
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
        {activeTab === 'overview'  && <OverviewTab projectId={project.id} memberCount={project.members.length} feed={activityFeed} />}
        {activeTab === 'paper'     && <YourPaperTab projectId={project.id} shared={project.shared} />}
        {activeTab === 'resources' && <ResourcesTab key={project.id} projectId={project.id} />}
        {activeTab === 'tasks'     && <TasksTab projectId={project.id} />}
        {activeTab === 'activity'  && <ActivityTab key={project.id} {...activityFeed} />}
        {activeTab === 'inbox'     && <InboxTab projectId={project.id} />}
      </main>
    </div>
  );
}
