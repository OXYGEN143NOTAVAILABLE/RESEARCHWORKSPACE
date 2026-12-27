import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Plus, Upload, Search, ArrowRight, ChevronRight,
  Clock, CheckCircle2, Circle, AlertCircle, Activity,
  FileText, BookOpen, Library, Link2,
} from 'lucide-react';
import { libraryItems } from '../data/library';
import { TopNav } from './TopNav';
import { ProfileModal } from './ProfileModal';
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

const ACTIVITY_ICON: Record<ActivityType, { bg: string; icon: React.ReactNode }> = {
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

// ─── sub-components ─────────────────────────────────────────────────────────

function QuickActions({
  onNewProject,
  onLibrary,
  onSearch,
}: {
  onNewProject: () => void;
  onLibrary: () => void;
  onSearch: () => void;
}) {
  return (
    <div className="flex gap-2 flex-wrap">
      <button
        onClick={onNewProject}
        className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-xl transition-colors shadow-sm"
      >
        <Plus className="w-4 h-4" /> New Project
      </button>
      <button
        onClick={onLibrary}
        className="flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-gray-50 text-gray-700 text-sm font-medium rounded-xl border border-gray-200 transition-colors"
      >
        <Library className="w-4 h-4 text-indigo-400" /> Personal Library
      </button>
      <button
        onClick={onSearch}
        className="flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-gray-50 text-gray-500 text-sm rounded-xl border border-gray-200 transition-colors"
      >
        <Search className="w-3.5 h-3.5" />
        <span className="text-xs">Search projects</span>
        <kbd className="ml-1 text-[10px] font-mono bg-gray-100 text-gray-400 px-1.5 py-0.5 rounded">⌘K</kbd>
      </button>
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
      className="w-full text-left bg-white border border-gray-200 rounded-2xl overflow-hidden hover:shadow-md hover:border-gray-300 transition-all group"
    >
      {/* Color band */}
      <div className={`h-1.5 bg-gradient-to-r ${grad}`} />
      <div className="p-4 flex items-start gap-4">
        <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${grad} flex items-center justify-center flex-none shadow-sm`}>
          <Clock className="w-5 h-5 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-1">Continue Working</p>
          <p className="text-sm font-semibold text-gray-800 truncate">{project.title}</p>
          {lastFilled && current ? (
            <p className="text-xs text-gray-500 mt-0.5">
              {lastFilled.title}
              <span className="text-gray-400"> · v{current.versionNumber} · {current.uploadedAt}</span>
            </p>
          ) : (
            <p className="text-xs text-gray-400 mt-0.5">No sections uploaded yet — start your paper</p>
          )}
          <div className="flex items-center gap-3 mt-2.5">
            <div className="flex-1 h-1 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-400 rounded-full transition-all"
                style={{ width: `${project.progress}%` }}
              />
            </div>
            <span className="text-[10px] font-medium text-gray-500 flex-none">{project.progress}%</span>
          </div>
        </div>
        <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-blue-500 group-hover:translate-x-0.5 transition-all flex-none mt-1" />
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
  const open = tasks.filter(t => t.status !== 'Completed').slice(0, 7);

  return (
    <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Open Tasks</p>
        <span className="text-[10px] font-medium text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
          {tasks.filter(t => t.status !== 'Completed').length} remaining
        </span>
      </div>

      {open.length === 0 ? (
        <div className="py-10 text-center">
          <CheckCircle2 className="w-8 h-8 text-green-200 mx-auto mb-2" />
          <p className="text-sm font-medium text-gray-500">All caught up!</p>
          <p className="text-xs text-gray-400">No open tasks right now.</p>
        </div>
      ) : (
        <div className="divide-y divide-gray-50">
          {open.map(task => {
            const proj = projectMap[task.projectId];
            const grad = proj ? FIELD_GRAD[proj.field] : 'from-gray-300 to-gray-400';
            return (
              <button
                key={`${task.projectId}-${task.id}`}
                onClick={() => navigate(`/project/${task.projectId}?tab=tasks`)}
                className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors text-left group"
              >
                {/* Priority dot */}
                <span className={`w-1.5 h-1.5 rounded-full flex-none ${PRIORITY_DOT[task.priority]}`} />

                {/* Status icon */}
                <span className="flex-none">{TASK_STATUS_ICON[task.status]}</span>

                {/* Task name */}
                <span className="flex-1 text-sm text-gray-700 truncate group-hover:text-gray-900">
                  {task.title}
                </span>

                {/* Project badge */}
                {proj && (
                  <span className={`hidden sm:flex items-center gap-1 flex-none`}>
                    <span className={`w-1.5 h-1.5 rounded-full bg-gradient-to-br ${grad}`} />
                    <span className="text-[10px] text-gray-400 truncate max-w-[80px]">
                      {proj.title.split(' ').slice(0, 2).join(' ')}
                    </span>
                  </span>
                )}

                {/* Due */}
                <span className="text-[10px] text-gray-400 flex-none whitespace-nowrap hidden md:block">
                  {task.due}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {tasks.filter(t => t.status !== 'Completed').length > 7 && (
        <button
          onClick={() => navigate('/projects')}
          className="w-full py-2.5 text-xs text-blue-600 hover:text-blue-700 border-t border-gray-100 hover:bg-blue-50 transition-colors"
        >
          View all {tasks.filter(t => t.status !== 'Completed').length} open tasks →
        </button>
      )}
    </div>
  );
}

function SectionMap({ project }: { project: ResearchProject }) {
  const navigate = useNavigate();
  const sections = paperByProject[project.id] ?? [];

  return (
    <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Paper Progress</p>
          <p className="text-[10px] text-gray-400 mt-0.5 truncate">{project.title}</p>
        </div>
        <button
          onClick={() => navigate(`/project/${project.id}?tab=paper`)}
          className="flex items-center gap-1 text-[10px] text-blue-600 hover:text-blue-700 flex-none ml-2"
        >
          Open <ChevronRight className="w-3 h-3" />
        </button>
      </div>

      <div className="p-4">
        <div className="grid grid-cols-3 gap-2">
          {sections.map(section => {
            const filled = section.versions.length > 0;
            const current = section.versions[0];
            const label = SECTION_SHORT[section.title] ?? section.title.split(' ')[0];
            const grad = FIELD_GRAD[project.field] ?? 'from-gray-400 to-gray-600';

            return (
              <button
                key={section.id}
                onClick={() => navigate(`/project/${project.id}?tab=paper`)}
                title={section.title}
                className={`relative rounded-xl overflow-hidden transition-all text-left group ${
                  filled
                    ? 'hover:shadow-sm hover:scale-[1.02]'
                    : 'hover:border-gray-300'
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
                  <div className="border-2 border-dashed border-gray-200 rounded-xl p-2.5 flex flex-col items-center justify-center min-h-[58px] hover:border-blue-200 hover:bg-blue-50 transition-colors">
                    <Plus className="w-3 h-3 text-gray-300 group-hover:text-blue-400 transition-colors" />
                    <p className="text-[9px] text-gray-400 mt-1 text-center leading-tight group-hover:text-blue-500">{label}</p>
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
              {sections.filter(s => s.versions.length > 0).length} filled
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded border-2 border-dashed border-gray-300 inline-block" />
              {sections.filter(s => s.versions.length === 0).length} empty
            </span>
          </div>
          <span className="text-[10px] font-medium text-gray-500">
            {Math.round((sections.filter(s => s.versions.length > 0).length / sections.length) * 100)}% complete
          </span>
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
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">My Projects</p>
        <button
          onClick={() => navigate('/projects')}
          className="flex items-center gap-1 text-[10px] text-blue-600 hover:text-blue-700"
        >
          All <ChevronRight className="w-3 h-3" />
        </button>
      </div>
      <div className="divide-y divide-gray-50">
        {myProjects.map(proj => {
          const tasks = taskMap[proj.id] ?? [];
          const done = tasks.filter(t => t.status === 'Completed').length;
          const grad = FIELD_GRAD[proj.field] ?? 'from-gray-400 to-gray-600';
          const hasActivity = (activityByProject[proj.id] ?? []).length > 0;

          return (
            <button
              key={proj.id}
              onClick={() => navigate(`/project/${proj.id}`)}
              className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-gray-50 transition-colors text-left group"
            >
              {/* Color dot */}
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
                    <div
                      className="h-full bg-blue-400 rounded-full"
                      style={{ width: `${proj.progress}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-gray-400">{proj.progress}%</span>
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

function TeamActivity({
  myProjects,
}: {
  myProjects: ResearchProject[];
}) {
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
      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
        <Activity className="w-3.5 h-3.5 text-gray-400" />
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Team Updates</p>
      </div>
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

// ─── personal library snippet ─────────────────────────────────────────────────

function RecentLibrary({ onViewAll }: { onViewAll: () => void }) {
  const recent = libraryItems.slice(0, 4);

  const itemIcon = (type: string, fileType?: string) => {
    if (type === 'link') return <Link2 className="w-3.5 h-3.5 text-indigo-400" />;
    if (fileType === 'DOCX') return <FileText className="w-3.5 h-3.5 text-blue-400" />;
    return <FileText className="w-3.5 h-3.5 text-red-400" />;
  };

  const itemBg = (type: string) =>
    type === 'link' ? 'bg-indigo-50' : type === 'file' ? 'bg-gray-100' : 'bg-red-50';

  return (
    <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <Library className="w-4 h-4 text-indigo-400" />
          <h3 className="text-sm font-semibold text-gray-700">Personal Library</h3>
          <span className="text-[10px] text-gray-400 font-normal">{libraryItems.length} saved</span>
        </div>
        <button
          onClick={onViewAll}
          className="text-xs text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1 transition-colors"
        >
          View all <ArrowRight className="w-3 h-3" />
        </button>
      </div>
      <div className="divide-y divide-gray-50">
        {recent.map(item => (
          <button
            key={item.id}
            onClick={onViewAll}
            className="w-full flex items-start gap-2.5 px-4 py-2.5 hover:bg-gray-50 transition-colors text-left group"
          >
            <div className={`w-6 h-6 rounded-md flex items-center justify-center flex-none mt-0.5 ${itemBg(item.type)}`}>
              {itemIcon(item.type, item.fileType)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-gray-700 truncate group-hover:text-blue-600 transition-colors">
                {item.title}
              </p>
              {item.why && (
                <p className="text-[10px] text-gray-400 truncate italic">{item.why}</p>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── main ────────────────────────────────────────────────────────────────────

export function HomePage() {
  const navigate = useNavigate();
  const [projectList, setProjectList] = React.useState(initialProjects);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const myProjects = projectList.filter(p =>
    p.members.some(m => m.name === MY_STUDENT.name)
  );
  const activeProject = myProjects.find(p => p.status === 'Active') ?? myProjects[0];

  // Flatten tasks across all my projects
  const allMyTasks = myProjects.flatMap(p =>
    (tasksByProject[p.id] ?? []).map(t => ({ ...t, projectId: p.id }))
  );
  const taskMap = Object.fromEntries(myProjects.map(p => [p.id, tasksByProject[p.id] ?? []]));
  const projectMap = Object.fromEntries(myProjects.map(p => [p.id, p]));

  const openTaskCount = allMyTasks.filter(t => t.status !== 'Completed').length;
  const activeCount = myProjects.filter(p => p.status === 'Active').length;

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
      <TopNav onProfileClick={() => setIsProfileOpen(true)} />

      <main className="pt-20 pb-12 px-4 sm:px-6 max-w-7xl mx-auto">
        <div className="space-y-5">

          {/* Greeting */}
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div>
              <p className="text-xs text-gray-400">{TODAY}</p>
              <h1 className="text-2xl sm:text-3xl font-semibold text-gray-800 mt-0.5">
                {greeting()}, {MY_STUDENT.name.split(' ')[0]}
              </h1>
              <p className="text-sm text-gray-400 mt-1">
                {openTaskCount > 0
                  ? `${openTaskCount} open task${openTaskCount !== 1 ? 's' : ''} across ${activeCount} active project${activeCount !== 1 ? 's' : ''}`
                  : `${activeCount} active project${activeCount !== 1 ? 's' : ''} — all tasks complete!`}
              </p>
            </div>
            <QuickActions
              onNewProject={() => setIsCreateOpen(true)}
              onLibrary={() => navigate('/library')}
              onSearch={() => navigate('/projects')}
            />
          </div>

          {/* Two-column layout */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-5 items-start">

            {/* ── Left: main column ── */}
            <div className="space-y-5">

              {/* Continue Working */}
              {activeProject && <ContinueWorking project={activeProject} />}

              {/* Open Tasks */}
              <OpenTasks tasks={allMyTasks} projectMap={projectMap} />

              {/* Paper Section Map — only on mobile (moves to sidebar on desktop) */}
              {activeProject && (
                <div className="lg:hidden">
                  <SectionMap project={activeProject} />
                </div>
              )}

            </div>

            {/* ── Right: sidebar ── */}
            <div className="space-y-5">

              {/* Section Map — desktop sidebar */}
              {activeProject && (
                <div className="hidden lg:block">
                  <SectionMap project={activeProject} />
                </div>
              )}

              {/* My Projects */}
              <MyProjects myProjects={myProjects} taskMap={taskMap} />

              {/* Team Activity */}
              <TeamActivity myProjects={myProjects} />

              {/* Personal Library snippet */}
              <RecentLibrary onViewAll={() => navigate('/library')} />

            </div>
          </div>

        </div>
      </main>

      <ProfileModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
      <CreateProjectModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreate={handleConfirmCreate}
      />
    </div>
  );
}
