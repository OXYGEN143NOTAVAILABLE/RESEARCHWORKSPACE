import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  Plus, Upload, Search, ArrowRight, ChevronRight,
  Clock, CheckCircle2, Circle, AlertCircle, Activity,
  FileText, BookOpen, Folder, ListChecks, Library,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { CreateProjectModal } from './CreateProjectModal';
import { ResearchProject } from '../data/projects';
import { useProjects } from '../context/ProjectsContext';
import { useCurrentUser } from '../context/CurrentUser';
import { Task } from '../data/tasks';
import { usePaperSections } from '../context/AppStore';
import { toast } from 'sonner';
import { getActivity, readKV, type ActivityEntry, type ActivityType } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { PaperIllustration } from './WorkspaceIdentity';
import { paperVersionLabel } from '../data/paper';
import { ProjectLoadState } from './ProjectLoadState';
import { displayProjectProgress, formatProjectProgress } from '../utils/projectProgress';

// ─── helpers ────────────────────────────────────────────────────────────────

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

const actionClass = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:brightness-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';
const secondaryClass = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-input bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

const STATUS_COLORS: Record<string, string> = {
  Active:    'bg-green-100 text-green-700',
  Planning:  'bg-blue-100 text-blue-700',
  'On Hold': 'bg-amber-100 text-amber-700',
  Completed: 'bg-gray-100 text-gray-600',
};

const TASK_STATUS_ICON: Record<string, React.ReactNode> = {
  'Pending':     <Circle className="w-3.5 h-3.5 text-gray-300" />,
  'In Progress': <Clock className="w-3.5 h-3.5 text-blue-400" />,
  'For Review':  <AlertCircle className="w-3.5 h-3.5 text-amber-400" />,
  'Completed':   <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />,
};

const PRIORITY_DOT: Record<string, string> = {
  High:   'bg-red-400',
  Medium: 'bg-amber-400',
  Low:    'bg-gray-300',
};

const ACTIVITY_ICON: Partial<Record<ActivityType, { bg: string; icon: React.ReactNode }>> & { comment: { bg: string; icon: React.ReactNode } } = {
  upload:   { bg: 'bg-blue-50',   icon: <Upload className="w-3 h-3 text-blue-500" /> },
  task:     { bg: 'bg-green-50',  icon: <CheckCircle2 className="w-3 h-3 text-green-500" /> },
  resource: { bg: 'bg-indigo-50', icon: <BookOpen className="w-3 h-3 text-indigo-500" /> },
  member:   { bg: 'bg-purple-50', icon: <Plus className="w-3 h-3 text-purple-500" /> },
  status:   { bg: 'bg-amber-50',  icon: <AlertCircle className="w-3 h-3 text-amber-500" /> },
  comment:  { bg: 'bg-gray-100',  icon: <FileText className="w-3 h-3 text-gray-400" /> },
};

const SECTION_SHORT: Record<string, string> = {
  'Research Proposal':                'Proposal',
  'Chapter 1 — Introduction':         'Ch. 1',
  'Chapter 2 — Review of Literature': 'Ch. 2',
  'Chapter 3 — Methodology':          'Ch. 3',
  'Chapter 4 — Results & Discussion': 'Ch. 4',
  'Chapter 5 — Conclusions':          'Ch. 5',
  'References':                        'Refs',
  'Appendices':                        'Appx.',
  'Final Manuscript':                  'Final',
};

// ─── panel header helper ─────────────────────────────────────────────────────

function PanelHeader({
  icon: Icon,
  title,
  right,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-3 border-b border-gray-200 px-4 sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <Icon className="size-4 shrink-0 text-accent-foreground" />
        <h2 className="text-base font-semibold tracking-tight text-gray-900">{title}</h2>
      </div>
      {right}
    </div>
  );
}

// ─── sub-components ─────────────────────────────────────────────────────────

function ResearchTools() {
  return (
    <section aria-labelledby="research-tools-title" className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <h2 id="research-tools-title" className="text-base font-semibold text-foreground">Research tools</h2>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {[
          { label: 'Reference Checker', detail: 'Check citations against public records.', to: '/reference-checker', icon: ListChecks },
          { label: 'Personal Library', detail: 'Find and organize saved sources.', to: '/library', icon: Library },
        ].map(({ label, detail, to, icon: Icon }) => (
          <Link key={to} to={to} className="flex min-h-16 items-center gap-3 rounded-lg border border-border p-3 hover:bg-muted">
            <Icon className="size-5 shrink-0 text-accent-foreground" aria-hidden="true" />
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-foreground">{label}</span><span className="block text-sm text-muted-foreground">{detail}</span></span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
}

function StatsRow({
  openTasks,
  activeProjects,
  paperPct,
}: {
  openTasks: number | string;
  activeProjects: number;
  paperPct: string;
}) {
  return (
    <dl className="grid grid-cols-1 gap-3 min-[440px]:grid-cols-3">
      {[
        { label: 'Open tasks', value: openTasks, icon: CheckCircle2 },
        { label: 'Active projects', value: activeProjects, icon: Folder },
        { label: 'Paper sections filled', value: paperPct, icon: FileText },
      ].map(({ label, value, icon: Icon }) => (
        <div key={label} className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card p-3 sm:p-4 min-[440px]:flex-col min-[440px]:items-start xl:flex-row xl:items-center">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground" aria-hidden="true"><Icon className="size-[18px]" /></span>
          <div className="min-w-0">
            <dt className="text-sm leading-tight text-muted-foreground">{label}</dt>
            <dd className={`mt-1 font-semibold leading-tight text-foreground ${typeof value === 'number' || /^\d/.test(value) ? 'text-2xl tabular-nums' : 'text-sm'}`}>{value}</dd>
          </div>
        </div>
      ))}
    </dl>
  );
}

function ContinueWorking({ project }: { project: ResearchProject }) {
  const [sections, , status] = usePaperSections(project.id);
  const lastFilled = status === 'ready' ? [...sections].reverse().find(s => s.versions.length > 0) : undefined;
  const current = lastFilled?.versions[0];
  const destination = lastFilled ? `/project/${project.id}/paper/${lastFilled.id}` : `/project/${project.id}?tab=paper`;

  return (
    <section aria-labelledby="continue-title" className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-2xl border border-border bg-secondary p-5 text-secondary-foreground sm:p-7">
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-sm font-semibold text-accent-foreground">Continue working</p>
        <h2 id="continue-title" className="mt-1 wrap-anywhere font-serif text-3xl leading-tight">{project.title}</h2>
        <p className="mt-2 wrap-anywhere text-sm text-muted-foreground">
          {lastFilled && current ? `${lastFilled.title} · ${paperVersionLabel(current)}` : status === 'loading' ? 'Checking for saved paper sections…' : status === 'error' ? 'Saved paper sections could not be loaded.' : 'No draft has been added yet.'}
        </p>
      </div>
      <Link to={destination} className={actionClass}>{lastFilled ? 'Resume draft' : 'Open paper'} <ArrowRight className="size-4" aria-hidden="true" /></Link>
    </section>
  );
}

function OpenTasks({
  tasks,
  projectMap,
  status,
  onRetry,
}: {
  tasks: Array<Task & { projectId: number }>;
  projectMap: Record<number, ResearchProject>;
  status: 'loading' | 'ready' | 'error';
  onRetry: () => void;
}) {
  const navigate = useNavigate();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const allOpen = tasks.filter(t => t.status !== 'Completed');
  const open = showAll ? allOpen : allOpen.slice(0, 7);
  const toggle = (key: string) => setExpandedId(prev => prev === key ? null : key);

  return (
    <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
      <PanelHeader
        icon={CheckCircle2}
        title="Open Tasks"
        right={
          status === 'ready' && <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
            {allOpen.length} remaining
          </span>
        }
      />

      {status === 'loading' ? <p role="status" className="p-5 text-sm text-muted-foreground">Loading tasks…</p> : status === 'error' ? (
        <div className="space-y-3 p-5"><p className="text-sm text-muted-foreground">Couldn’t load all project tasks.</p><button type="button" onClick={onRetry} className={secondaryClass}>Retry tasks</button></div>
      ) : open.length === 0 ? (
        <div className="px-5 py-6">
          <p className="text-sm font-semibold text-gray-900">No open tasks</p>
          <p className="mt-1 text-sm text-gray-700">Tasks you add to a project will appear here until they’re completed.</p>
        </div>
      ) : (
        <div className="divide-y divide-gray-50">
          {open.map(task => {
            const key = `${task.projectId}-${task.id}`;
            const isExpanded = expandedId === key;
            const proj = projectMap[task.projectId];
            return (
              <div key={key}>
                <button
                  onClick={() => toggle(key)}
                  aria-expanded={isExpanded}
                  className={`w-full flex items-center gap-3 px-4 py-3 transition-colors text-left group ${
                    isExpanded ? 'bg-gray-50' : 'hover:bg-gray-50'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full flex-none ${PRIORITY_DOT[task.priority]}`} />
                  <span className="flex-none">{TASK_STATUS_ICON[task.status]}</span>
                  <span className={`flex-1 text-sm truncate transition-colors ${
                    isExpanded ? 'text-gray-900 font-medium' : 'text-gray-700 group-hover:text-gray-900'
                  }`}>
                    {task.title}
                  </span>
                  {proj && (
                    <span className="hidden sm:flex items-center gap-1 flex-none">
                      <span className="size-1.5 rounded-full bg-ring" />
                      <span className="text-[10px] text-gray-400 truncate max-w-[80px]">
                        {proj.title.split(' ').slice(0, 2).join(' ')}
                      </span>
                    </span>
                  )}
                  <span className="text-[10px] text-gray-400 flex-none whitespace-nowrap hidden md:block">
                    {task.due}
                  </span>
                  <ChevronRight className={`w-3.5 h-3.5 flex-none transition-all duration-150 ${
                    isExpanded ? 'rotate-90 text-blue-400' : 'text-gray-300 group-hover:text-gray-400'
                  }`} />
                </button>

                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      key="detail"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.15 }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-3 pt-2 bg-gray-50/80 border-t border-gray-100 space-y-2.5">
                        {task.description && (
                          <p className="text-xs text-gray-500 leading-relaxed">{task.description}</p>
                        )}
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <div className="flex items-center gap-1.5">
                            <div className="w-5 h-5 rounded-full bg-indigo-100 flex items-center justify-center flex-none">
                              <span className="text-indigo-700 font-semibold text-[9px]">{task.initials}</span>
                            </div>
                            <span className="text-[11px] text-gray-600">{task.assignee}</span>
                          </div>
                          <span className="flex items-center gap-1 text-[11px] text-gray-500">
                            <Clock className="w-3 h-3" />{task.due}
                          </span>
                          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                            task.priority === 'High'   ? 'bg-red-100 text-red-600' :
                            task.priority === 'Medium' ? 'bg-amber-100 text-amber-600' :
                            'bg-gray-100 text-gray-500'
                          }`}>{task.priority}</span>
                          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                            task.status === 'In Progress' ? 'bg-blue-100 text-blue-700' :
                            task.status === 'For Review'  ? 'bg-amber-100 text-amber-700' :
                            'bg-gray-100 text-gray-500'
                          }`}>{task.status}</span>
                        </div>
                        <button
                          onClick={(e) => { e.stopPropagation(); navigate(`/project/${task.projectId}?tab=tasks`); }}
                          className="flex min-h-11 items-center gap-1 text-sm font-medium text-accent-foreground hover:underline"
                        >
                          Go to project tasks <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}

      {status === 'ready' && allOpen.length > 7 && (
        <button
          onClick={() => setShowAll(p => !p)}
          aria-expanded={showAll}
          className="min-h-11 w-full border-t border-border text-sm font-medium text-accent-foreground hover:bg-accent"
        >
          {showAll ? 'Show fewer ↑' : `View all ${allOpen.length} open tasks ↓`}
        </button>
      )}
    </div>
  );
}

function SectionMap({ project }: { project: ResearchProject }) {
  const navigate = useNavigate();
  const [sections, , status, reload] = usePaperSections(project.id);
  const filledCount = sections.filter(s => s.versions.length > 0).length;
  const pct = sections.length > 0 ? Math.round((filledCount / sections.length) * 100) : 0;

  return (
    <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
      <PanelHeader
        icon={FileText}
        title="Paper Progress"
        right={
          <button
            onClick={() => navigate(`/project/${project.id}?tab=paper`)}
            className="flex min-h-11 items-center gap-1 rounded-md px-2 text-sm font-semibold text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
          >
            Open <ChevronRight className="w-3 h-3" />
          </button>
        }
      />

      {status === 'loading' ? <p role="status" className="p-4 text-sm text-muted-foreground">Loading paper sections…</p> : status === 'error' ? (
        <div className="space-y-3 p-4"><p className="text-sm text-muted-foreground">Couldn’t load paper sections.</p><button className={secondaryClass} onClick={() => void reload().catch(() => {})}>Retry sections</button></div>
      ) : <div className="p-4">
        <div className="grid grid-cols-3 gap-2 @min-[30rem]/paper:grid-cols-[repeat(auto-fit,minmax(5.25rem,1fr))]">
          {sections.map(section => {
            const filled = section.versions.length > 0;
            const current = section.versions[0];
            const label = SECTION_SHORT[section.title] ?? section.title.split(' ')[0];

            return (
              <button
                key={section.id}
                onClick={() => navigate(filled ? `/project/${project.id}/paper/${section.id}` : `/project/${project.id}?tab=paper`)}
                aria-label={`${section.title}, ${filled ? `version ${current.versionNumber}` : 'no version yet'}`}
                title={section.title}
                className="flex min-h-12 min-w-0 flex-col items-start justify-center gap-0.5 rounded-lg border border-border bg-card px-2 py-1.5 text-left hover:border-ring hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="wrap-anywhere text-sm font-semibold leading-tight text-foreground">{label}</span>
                <span className={`rounded px-1 text-xs ${filled ? 'bg-accent text-accent-foreground' : 'bg-muted text-muted-foreground'}`}>{filled ? `v${current.versionNumber}` : 'Empty'}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap justify-between gap-1 text-sm text-muted-foreground">
          <span>{filledCount} of {sections.length} filled</span>
          <span>{pct}% complete</span>
        </div>
      </div>}
    </div>
  );
}

function MyProjects({
  myProjects,
  taskMap,
}: {
  myProjects: ResearchProject[];
  taskMap: Record<number, Task[]>;
}) {
  const navigate = useNavigate();
  return (
    <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
      <PanelHeader
        icon={Folder}
        title="My Projects"
        right={
          <button
            onClick={() => navigate('/projects')}
            className="flex items-center gap-1 text-[10px] text-blue-600 hover:text-blue-700 transition-colors"
          >
            All <ChevronRight className="w-3 h-3" />
          </button>
        }
      />
      <div className="divide-y divide-gray-50">
        {myProjects.map(proj => {
          const tasks = taskMap[proj.id] ?? [];
          const done = tasks.filter(t => t.status === 'Completed').length;
          const progress = displayProjectProgress(proj);

          return (
            <button
              key={proj.id}
              onClick={() => navigate(`/project/${proj.id}`)}
              className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors text-left group"
            >
              <div className="size-2.5 flex-none rounded-full bg-ring" />

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-gray-800 truncate group-hover:text-gray-900">{proj.title}</p>
                  <span className={`hidden sm:inline-block flex-none text-[9px] font-semibold px-1.5 py-0.5 rounded-full ${STATUS_COLORS[proj.status]}`}>
                    {proj.status}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  {progress != null && <div className="h-1 max-w-[80px] flex-1 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
                  </div>}
                  <span className="text-sm text-muted-foreground">{formatProjectProgress(proj)}</span>
                  {tasks.length > 0 && (
                    <span className="text-[10px] text-gray-400">· {done}/{tasks.length} tasks</span>
                  )}
                </div>
              </div>

              <ChevronRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-blue-400 transition-colors flex-none" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function TeamActivity({ myProjects }: { myProjects: ResearchProject[]; currentUserName: string }) {
  const navigate = useNavigate();
  const [feed, setFeed] = useState<(ActivityEntry & { projectId: number })[]>([]);
  const [feedState, setFeedState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setFeed([]);
    setFeedState('loading');
    void Promise.allSettled(myProjects.map(async project =>
      (await getActivity(project.id, signal)).map(entry => ({ ...entry, projectId: project.id })),
    )).then(result => {
      if (signal.aborted) return;
      setFeed(result.flatMap(entry => entry.status === 'fulfilled' ? entry.value : []).sort((a, b) => b.id - a.id).slice(0, 6));
      setFeedState(result.some(entry => entry.status === 'rejected') ? 'error' : 'ready');
    });
    return () => controller.abort();
  }, [myProjects, attempt]);

  return (
    <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
      <PanelHeader icon={Activity} title="Recent Project Activity" />

      {feedState === 'error' && <div className="space-y-1 p-4 text-sm"><p role="alert">Some project activity couldn’t be loaded.</p><button type="button" className="min-h-11 rounded-lg border border-input px-3 hover:bg-muted" onClick={() => setAttempt(value => value + 1)}>Retry</button></div>}
      {feedState === 'loading' && <p role="status" className="p-4 text-sm text-muted-foreground">Loading recent activity…</p>}
      {feedState === 'ready' && feed.length === 0 && (
        <div className="py-8 text-center">
          <p className="text-sm text-gray-600">No recent project activity.</p>
        </div>
      )}
      {feed.length > 0 && (
        <div className="divide-y divide-gray-50">
          {feed.map((entry, i) => {
            const cfg = ACTIVITY_ICON[entry.type] ?? ACTIVITY_ICON.comment;
            return (
              <button
                key={i}
                onClick={() => navigate(`/project/${entry.projectId}`)}
                className="w-full flex items-start gap-3 px-4 py-3 hover:bg-gray-50 transition-colors text-left"
              >
                <div className={`w-6 h-6 rounded-lg flex items-center justify-center flex-none mt-0.5 ${cfg.bg}`}>
                  {cfg.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-gray-600 leading-snug">
                    <span className="font-semibold text-gray-800">{entry.author.split(' ')[0]}</span>
                    {' '}{entry.action}
                    {entry.detail && <span className="text-gray-500"> · {entry.detail}</span>}
                  </p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{entry.timestamp}</p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── main ────────────────────────────────────────────────────────────────────

export function HomePage() {
  const navigate = useNavigate();
  const { projects: projectList, addProject, status, reload } = useProjects();
  const currentUser = useCurrentUser();
  const { user } = useAuth();
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const myProjects = projectList;
  const activeProject = myProjects.find(p => p.status === 'Active') ?? myProjects.find(p => p.status === 'Planning');
  const [paperSections, , paperStatus] = usePaperSections(activeProject?.id ?? 0);

  const [taskLoad, setTaskLoad] = useState<{ projects: ResearchProject[]; status: 'ready' | 'error'; map: Record<number, Task[]> }>();
  const [taskRetry, setTaskRetry] = useState(0);
  const taskStatus = taskLoad?.projects === myProjects ? taskLoad.status : 'loading';
  const taskMap = taskLoad?.projects === myProjects ? taskLoad.map : {};
  useEffect(() => {
    let active = true;
    if (user) {
      void Promise.all(myProjects.map(async project => [
        project.id, await readKV<Task[]>(`${user.id}:tasks:${project.id}`) ?? [],
      ] as const)).then(entries => {
        if (active) setTaskLoad({ projects: myProjects, status: 'ready', map: Object.fromEntries(entries) });
      }).catch(() => {
        if (active) setTaskLoad({ projects: myProjects, status: 'error', map: {} });
      });
    }
    return () => { active = false; };
  }, [myProjects, user?.id, taskRetry]);
  const allMyTasks = myProjects.flatMap(project => (taskMap[project.id] ?? []).map(task => ({ ...task, projectId: project.id })));
  const projectMap = Object.fromEntries(myProjects.map(p => [p.id, p]));

  const openTaskCount = allMyTasks.filter(t => t.status !== 'Completed').length;
  const activeCount = myProjects.filter(p => p.status === 'Active').length;
  const paperPct = !activeProject ? 'No active paper' : paperStatus === 'ready' ? `${paperSections.filter(section => section.versions.length > 0).length}/${paperSections.length}` : paperStatus === 'loading' ? 'Loading…' : 'Unavailable';
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  const handleConfirmCreate = async (data: { title: string; description: string; field: string }) => {
    const newProject = await addProject(data, { name: currentUser.name, initials: currentUser.initials });
    toast.success('Project created', { description: newProject.title });
    navigate(`/project/${newProject.id}`);
  };

  return (
    <div className="min-h-[calc(100dvh-3.5rem)]">
      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-8 sm:py-10">
        <div className="space-y-6">

          {/* Greeting */}
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-muted-foreground">{today}</p>
              <h1 className="mt-2 break-words font-serif text-4xl leading-tight tracking-tight text-gray-900 sm:text-5xl">
                {greeting()}, {currentUser.name.split(' ')[0]}
              </h1>
              <p className="mt-2 text-sm text-gray-700">Pick up a draft, check your tasks, or start a new project.</p>
            </div>
            {status === 'ready' && myProjects.length > 0 && <div className="flex flex-wrap gap-2">
              <button className={secondaryClass} onClick={() => setIsCreateOpen(true)}><Plus className="size-4" /> New project</button>
              <Link className={secondaryClass} to="/projects/import">Bring in existing research</Link>
            </div>}
          </div>

          {status !== 'ready' ? (
            <ProjectLoadState loading={status === 'loading'} onRetry={() => void reload().catch(() => {})} />
          ) : !myProjects.length ? (
            <section aria-labelledby="first-project-title" className="relative grid min-h-72 overflow-hidden rounded-2xl border border-border bg-secondary p-6 text-secondary-foreground sm:p-9 md:grid-cols-[1.1fr_1fr] md:items-center">
              <div className="relative z-10 max-w-lg">
                <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-accent-foreground">Getting started</p>
                <h2 id="first-project-title" className="font-serif text-4xl leading-[1.04] tracking-tight sm:text-5xl">Start your first research project</h2>
                <p className="mb-6 mt-4 max-w-md text-sm leading-6 text-muted-foreground">A project gives you one place to organize tasks, save sources, and keep a version history for your paper.</p>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => setIsCreateOpen(true)} className={actionClass}><Plus className="size-4" /> Create project</button>
                  <Link to="/projects/import" className={secondaryClass}>Bring in existing research</Link>
                </div>
              </div>
              <PaperIllustration className="mx-auto mt-5 h-auto max-h-60 w-full max-w-sm md:mt-0" />
            </section>
          ) : <>
          {activeProject && <ContinueWorking project={activeProject} />}
          <StatsRow
            openTasks={taskStatus === 'ready' ? openTaskCount : taskStatus === 'loading' ? 'Loading…' : 'Unavailable'}
            activeProjects={activeCount}
            paperPct={paperPct}
          />

          <div className="@container grid grid-cols-1 items-start gap-4">
            <div className="grid min-w-0 grid-cols-1 items-start gap-4 @min-[48rem]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
              <OpenTasks tasks={allMyTasks} projectMap={projectMap} status={taskStatus} onRetry={() => { setTaskLoad(undefined); setTaskRetry(count => count + 1); }} />
              <MyProjects myProjects={myProjects} taskMap={taskMap} />
            </div>
            <div className={`grid min-w-0 grid-cols-1 items-start gap-4 ${activeProject ? '@min-[48rem]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]' : ''}`}>
              {activeProject && <div className="@container/paper min-w-0"><SectionMap project={activeProject} /></div>}
              <TeamActivity myProjects={myProjects} currentUserName={currentUser.name} />
            </div>
          </div>
          </>}
          <ResearchTools />
        </div>
      </main>

      <CreateProjectModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreate={handleConfirmCreate}
      />
    </div>
  );
}
