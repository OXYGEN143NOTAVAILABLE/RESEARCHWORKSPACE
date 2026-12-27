import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Plus, Upload, Search, ArrowRight, ChevronRight,
  Clock, CheckCircle2, Circle, AlertCircle, Activity,
  FileText, BookOpen, Folder,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { CreateProjectModal, CreateProjectData } from './CreateProjectModal';
import { projects as initialProjects, ResearchProject, MY_STUDENT } from '../data/projects';
import { tasksByProject, Task } from '../data/tasks';
import { paperByProject } from '../data/paper';
import { activityByProject, ActivityType } from '../data/activity';
import { toast } from 'sonner';

// ─── helpers ────────────────────────────────────────────────────────────────

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

const TODAY = new Date().toLocaleDateString('en-US', {
  weekday: 'long', month: 'long', day: 'numeric',
});

const FIELD_GRAD: Record<string, string> = {
  'Computer Science':      'from-blue-400 to-indigo-500',
  'Biology':               'from-green-400 to-teal-500',
  'Psychology':            'from-purple-400 to-pink-500',
  'Engineering':           'from-orange-400 to-amber-500',
  'Environmental Science': 'from-emerald-400 to-green-600',
  'Education':             'from-rose-400 to-pink-500',
};

const STATUS_COLORS: Record<string, string> = {
  Active:    'bg-emerald-100 text-emerald-700',
  Planning:  'bg-blue-100 text-blue-700',
  'On Hold': 'bg-amber-100 text-amber-700',
  Completed: 'bg-gray-100 text-gray-500',
};

const TASK_STATUS_ICON: Record<string, React.ReactNode> = {
  'Pending':     <Circle className="w-3.5 h-3.5 text-gray-300" />,
  'In Progress': <Clock className="w-3.5 h-3.5 text-blue-400" />,
  'For Review':  <AlertCircle className="w-3.5 h-3.5 text-amber-400" />,
  'Completed':   <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />,
};

const PRIORITY_BORDER: Record<string, string> = {
  High:   'border-l-red-400',
  Medium: 'border-l-amber-300',
  Low:    'border-l-transparent',
};

const ACTIVITY_ICON: Record<ActivityType, { bg: string; icon: React.ReactNode }> = {
  upload:   { bg: 'bg-blue-50',    icon: <Upload className="w-3 h-3 text-blue-500" /> },
  task:     { bg: 'bg-emerald-50', icon: <CheckCircle2 className="w-3 h-3 text-emerald-500" /> },
  resource: { bg: 'bg-indigo-50',  icon: <BookOpen className="w-3 h-3 text-indigo-500" /> },
  member:   { bg: 'bg-purple-50',  icon: <Plus className="w-3 h-3 text-purple-500" /> },
  status:   { bg: 'bg-amber-50',   icon: <AlertCircle className="w-3 h-3 text-amber-500" /> },
  comment:  { bg: 'bg-gray-100',   icon: <FileText className="w-3 h-3 text-gray-400" /> },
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
    <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
      <div className="flex items-center gap-1.5">
        <Icon className="w-3.5 h-3.5 text-indigo-400" />
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{title}</p>
      </div>
      {right}
    </div>
  );
}

// ─── sub-components ─────────────────────────────────────────────────────────

function QuickActions({
  onNewProject,
  onSearch,
}: {
  onNewProject: () => void;
  onSearch: () => void;
}) {
  return (
    <div className="flex gap-2 flex-wrap">
      <button
        onClick={onNewProject}
        className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl transition-colors shadow-sm"
      >
        <Plus className="w-4 h-4" /> New Project
      </button>
      <button
        onClick={onSearch}
        className="flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-gray-50 text-gray-500 text-sm rounded-xl border border-gray-200 transition-colors"
      >
        <Search className="w-3.5 h-3.5" />
        <span className="text-xs">Search projects</span>
      </button>
    </div>
  );
}

function StatsRow({
  openTasks,
  activeProjects,
  paperPct,
}: {
  openTasks: number;
  activeProjects: number;
  paperPct: number;
}) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {/* Open tasks — dominant tile */}
      <div className="bg-indigo-600 rounded-2xl px-5 py-4 flex items-center gap-4">
        <div className="min-w-0">
          <p className="text-3xl font-bold text-white leading-none tabular-nums">{openTasks}</p>
          <p className="text-xs font-medium text-indigo-200 mt-1.5 leading-none">open tasks</p>
        </div>
      </div>

      {/* Active projects */}
      <div className="bg-white border border-gray-200 rounded-2xl px-4 py-3.5 flex items-center gap-3">
        <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center flex-none">
          <Activity className="w-4 h-4 text-emerald-500" />
        </div>
        <div className="min-w-0">
          <p className="text-xl font-bold text-gray-800 leading-none tabular-nums">{activeProjects}</p>
          <p className="text-[10px] text-gray-400 mt-1 leading-none">active projects</p>
        </div>
      </div>

      {/* Paper progress */}
      <div className="bg-white border border-gray-200 rounded-2xl px-4 py-3.5 flex items-center gap-3">
        <div className="w-8 h-8 rounded-xl bg-violet-50 flex items-center justify-center flex-none">
          <FileText className="w-4 h-4 text-violet-400" />
        </div>
        <div className="min-w-0">
          <p className="text-xl font-bold text-gray-800 leading-none tabular-nums">{paperPct}%</p>
          <p className="text-[10px] text-gray-400 mt-1 leading-none">paper progress</p>
        </div>
      </div>
    </div>
  );
}

function ContinueWorking({ project }: { project: ResearchProject }) {
  const navigate = useNavigate();
  const sections = paperByProject[project.id] ?? [];
  const lastFilled = [...sections].reverse().find(s => s.versions.length > 0);
  const current = lastFilled?.versions[0];
  const grad = FIELD_GRAD[project.field] ?? 'from-gray-400 to-gray-600';

  const handleContinue = () => {
    if (lastFilled) {
      navigate(`/project/${project.id}/paper/${lastFilled.id}`);
    } else {
      navigate(`/project/${project.id}?tab=paper`);
    }
  };

  return (
    <button
      onClick={handleContinue}
      className="w-full text-left bg-slate-900 hover:bg-slate-800 rounded-2xl overflow-hidden transition-all group shadow-sm shadow-slate-900/10"
    >
      {/* Field-color accent bar */}
      <div className={`h-[3px] bg-gradient-to-r ${grad}`} />
      <div className="p-5 flex items-start gap-4">
        <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${grad} flex items-center justify-center flex-none opacity-90`}>
          <Clock className="w-[18px] h-[18px] text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1">Continue Working</p>
          <p className="text-sm font-semibold text-white truncate">{project.title}</p>
          {lastFilled && current ? (
            <p className="text-xs text-slate-400 mt-0.5">
              {lastFilled.title}
              <span className="text-slate-500"> · v{current.versionNumber} · {current.uploadedAt}</span>
            </p>
          ) : (
            <p className="text-xs text-slate-500 mt-0.5">No sections uploaded yet — start your paper</p>
          )}
          <div className="flex items-center gap-3 mt-3">
            <div className="flex-1 h-[3px] bg-slate-700 rounded-full overflow-hidden">
              <div
                className={`h-full bg-gradient-to-r ${grad} rounded-full transition-all`}
                style={{ width: `${project.progress}%` }}
              />
            </div>
            <span className="text-[10px] font-medium text-slate-400 flex-none">{project.progress}%</span>
          </div>
        </div>
        <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-white group-hover:translate-x-0.5 transition-all flex-none mt-1" />
      </div>
    </button>
  );
}

function OpenTasks({
  tasks,
  projectMap,
}: {
  tasks: Array<Task & { projectId: number }>;
  projectMap: Record<number, ResearchProject>;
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
          <span className="text-[10px] font-medium text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
            {allOpen.length} remaining
          </span>
        }
      />

      {open.length === 0 ? (
        <div className="py-10 text-center">
          <CheckCircle2 className="w-8 h-8 text-emerald-200 mx-auto mb-2" />
          <p className="text-sm font-medium text-gray-500">All caught up!</p>
          <p className="text-xs text-gray-400">No open tasks right now.</p>
        </div>
      ) : (
        <div className="divide-y divide-gray-50">
          {open.map(task => {
            const key = `${task.projectId}-${task.id}`;
            const isExpanded = expandedId === key;
            const proj = projectMap[task.projectId];
            const grad = proj ? FIELD_GRAD[proj.field] : 'from-gray-300 to-gray-400';
            return (
              <div key={key}>
                <button
                  onClick={() => toggle(key)}
                  className={`w-full flex items-center gap-3 px-4 py-3 transition-colors text-left group border-l-2 ${PRIORITY_BORDER[task.priority]} ${
                    isExpanded ? 'bg-gray-50' : 'hover:bg-gray-50'
                  }`}
                >
                  <span className="flex-none">{TASK_STATUS_ICON[task.status]}</span>
                  <span className={`flex-1 text-sm truncate transition-colors ${
                    isExpanded ? 'text-gray-900 font-medium' : 'text-gray-700 group-hover:text-gray-900'
                  }`}>
                    {task.title}
                  </span>
                  {proj && (
                    <span className="hidden sm:flex items-center gap-1 flex-none">
                      <span className={`w-1.5 h-1.5 rounded-full bg-gradient-to-br ${grad}`} />
                      <span className="text-[10px] text-gray-400 truncate max-w-[80px]">
                        {proj.title.split(' ').slice(0, 2).join(' ')}
                      </span>
                    </span>
                  )}
                  <span className="text-[10px] text-gray-400 flex-none whitespace-nowrap hidden md:block">
                    {task.due}
                  </span>
                  <ChevronRight className={`w-3.5 h-3.5 flex-none transition-all duration-150 ${
                    isExpanded ? 'rotate-90 text-indigo-400' : 'text-gray-300 group-hover:text-gray-400'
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
                      <div className="px-4 pb-3 pt-2.5 bg-indigo-50/40 border-t border-indigo-100/60 space-y-2.5">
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
                          className="flex items-center gap-1 text-[11px] text-indigo-600 hover:text-indigo-700 font-medium transition-colors"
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

      {allOpen.length > 7 && (
        <button
          onClick={() => setShowAll(p => !p)}
          className="w-full py-2.5 text-xs text-indigo-600 hover:text-indigo-700 border-t border-gray-100 hover:bg-indigo-50/40 transition-colors"
        >
          {showAll ? 'Show fewer ↑' : `View all ${allOpen.length} open tasks ↓`}
        </button>
      )}
    </div>
  );
}

function SectionMap({ project }: { project: ResearchProject }) {
  const navigate = useNavigate();
  const sections = paperByProject[project.id] ?? [];
  const grad = FIELD_GRAD[project.field] ?? 'from-gray-400 to-gray-600';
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
            className="flex items-center gap-1 text-[10px] text-indigo-600 hover:text-indigo-700 transition-colors font-medium"
          >
            Open <ChevronRight className="w-3 h-3" />
          </button>
        }
      />

      <div className="p-4">
        <div className="grid grid-cols-3 gap-2">
          {sections.map(section => {
            const filled = section.versions.length > 0;
            const current = section.versions[0];
            const label = SECTION_SHORT[section.title] ?? section.title.split(' ')[0];

            return (
              <button
                key={section.id}
                onClick={() => navigate(`/project/${project.id}?tab=paper`)}
                title={section.title}
                className={`relative rounded-xl overflow-hidden transition-all text-left group ${
                  filled ? 'hover:shadow-sm hover:scale-[1.02]' : ''
                }`}
              >
                {filled ? (
                  <div className="bg-gray-50 border border-gray-200 rounded-xl p-2.5">
                    <div className={`h-0.5 w-6 rounded bg-gradient-to-r ${grad} mb-2`} />
                    <p className="text-[10px] font-semibold text-gray-700 leading-tight">{label}</p>
                    {current && (
                      <p className="text-[9px] text-gray-400 mt-0.5">v{current.versionNumber}</p>
                    )}
                  </div>
                ) : (
                  <div className="border-2 border-dashed border-gray-200 rounded-xl p-2.5 flex flex-col items-center justify-center min-h-[58px] hover:border-indigo-200 hover:bg-indigo-50/40 transition-colors">
                    <Plus className="w-3 h-3 text-gray-300 group-hover:text-indigo-400 transition-colors" />
                    <p className="text-[9px] text-gray-400 mt-1 text-center leading-tight group-hover:text-indigo-500">{label}</p>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between mt-3">
          <div className="flex items-center gap-3 text-[10px] text-gray-400">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded bg-gray-200 inline-block" />
              {filledCount} filled
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded border-2 border-dashed border-gray-300 inline-block" />
              {sections.length - filledCount} empty
            </span>
          </div>
          <span className="text-[10px] font-semibold text-gray-600">{pct}%</span>
        </div>
      </div>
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
            className="flex items-center gap-1 text-[10px] text-indigo-600 hover:text-indigo-700 transition-colors font-medium"
          >
            All <ChevronRight className="w-3 h-3" />
          </button>
        }
      />
      <div className="divide-y divide-gray-50">
        {myProjects.map(proj => {
          const tasks = taskMap[proj.id] ?? [];
          const done = tasks.filter(t => t.status === 'Completed').length;
          const grad = FIELD_GRAD[proj.field] ?? 'from-gray-400 to-gray-600';

          return (
            <button
              key={proj.id}
              onClick={() => navigate(`/project/${proj.id}`)}
              className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors text-left group"
            >
              <div className={`w-2.5 h-2.5 rounded-full bg-gradient-to-br ${grad} flex-none`} />

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-gray-800 truncate group-hover:text-gray-900">{proj.title}</p>
                  <span className={`hidden sm:inline-block flex-none text-[9px] font-semibold px-1.5 py-0.5 rounded-full ${STATUS_COLORS[proj.status]}`}>
                    {proj.status}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <div className="flex-1 h-1 bg-gray-100 rounded-full overflow-hidden max-w-[80px]">
                    <div className="h-full bg-indigo-400 rounded-full" style={{ width: `${proj.progress}%` }} />
                  </div>
                  <span className="text-[10px] text-gray-400">{proj.progress}%</span>
                  {tasks.length > 0 && (
                    <span className="text-[10px] text-gray-400">· {done}/{tasks.length} tasks</span>
                  )}
                </div>
              </div>

              <ChevronRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-indigo-400 transition-colors flex-none" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function TeamActivity({ myProjects }: { myProjects: ResearchProject[] }) {
  const navigate = useNavigate();
  const feed = myProjects
    .flatMap(p =>
      (activityByProject[p.id] ?? [])
        .filter(e => e.author !== MY_STUDENT.name)
        .slice(0, 4)
        .map(e => ({ ...e, projectId: p.id, projectTitle: p.title }))
    )
    .slice(0, 8);

  return (
    <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
      <PanelHeader icon={Activity} title="Team Updates" />

      {feed.length === 0 ? (
        <div className="py-8 text-center">
          <p className="text-xs text-gray-400">No recent team activity.</p>
        </div>
      ) : (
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
                  <p className="text-[10px] text-gray-400 mt-0.5">{entry.time}</p>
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
  const [projectList, setProjectList] = React.useState(initialProjects);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const myProjects = projectList.filter(p =>
    p.members.some(m => m.name === MY_STUDENT.name)
  );
  const activeProject = myProjects.find(p => p.status === 'Active') ?? myProjects[0];

  const allMyTasks = myProjects.flatMap(p =>
    (tasksByProject[p.id] ?? []).map(t => ({ ...t, projectId: p.id }))
  );
  const taskMap = Object.fromEntries(myProjects.map(p => [p.id, tasksByProject[p.id] ?? []]));
  const projectMap = Object.fromEntries(myProjects.map(p => [p.id, p]));

  const openTaskCount = allMyTasks.filter(t => t.status !== 'Completed').length;
  const activeCount = myProjects.filter(p => p.status === 'Active').length;
  const paperPct = activeProject?.progress ?? 0;

  const handleConfirmCreate = (data: CreateProjectData) => {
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
    toast.success('Project created', { description: data.title });
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <main className="py-8 px-6 max-w-5xl mx-auto">
        <div className="space-y-5">

          {/* Greeting */}
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-widest">{TODAY}</p>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mt-1">
                {greeting()}, {MY_STUDENT.name.split(' ')[0]}
              </h1>
            </div>
            <QuickActions
              onNewProject={() => setIsCreateOpen(true)}
              onSearch={() => navigate('/projects')}
            />
          </div>

          {/* Stats strip */}
          <StatsRow
            openTasks={openTaskCount}
            activeProjects={activeCount}
            paperPct={paperPct}
          />

          {/* Two-column layout */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-5 items-start">

            {/* ── Left ── */}
            <div className="space-y-5">
              {activeProject && <ContinueWorking project={activeProject} />}
              <OpenTasks tasks={allMyTasks} projectMap={projectMap} />
              {activeProject && (
                <div className="lg:hidden">
                  <SectionMap project={activeProject} />
                </div>
              )}
            </div>

            {/* ── Right ── */}
            <div className="space-y-5">
              {activeProject && (
                <div className="hidden lg:block">
                  <SectionMap project={activeProject} />
                </div>
              )}
              <MyProjects myProjects={myProjects} taskMap={taskMap} />
              <TeamActivity myProjects={myProjects} />
            </div>

          </div>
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
