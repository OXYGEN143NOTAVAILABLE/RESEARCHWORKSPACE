import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import {
  ArrowLeft, Users, FileText, CheckSquare, Link2,
  Activity, Clock, ChevronRight, LayoutGrid, Circle,
  CheckCircle2, AlertCircle, Eye,
} from 'lucide-react';
import { TopNav } from './TopNav';
import { ProfileModal } from './ProfileModal';
import { YourPaperTab } from './YourPaperTab';
import { ResourcesTab } from './ResourcesTab';
import { TasksTab } from './TasksTab';
import { ActivityTab } from './ActivityTab';
import { projects } from '../data/projects';
import { paperByProject } from '../data/paper';
import { tasksByProject } from '../data/tasks';
import { activityByProject } from '../data/activity';

const navTabs = [
  { key: 'overview',  label: 'Overview',   icon: LayoutGrid },
  { key: 'paper',     label: 'Your Paper', icon: FileText },
  { key: 'tasks',     label: 'Tasks',      icon: CheckSquare },
  { key: 'resources', label: 'Resources',  icon: Link2 },
  { key: 'activity',  label: 'Activity',   icon: Activity },
];

const statusColors: Record<string, string> = {
  Active:    'bg-green-100 text-green-700',
  Planning:  'bg-blue-100 text-blue-700',
  'On Hold': 'bg-amber-100 text-amber-700',
  Completed: 'bg-gray-100 text-gray-600',
};

const taskStatusConfig: Record<string, { label: string; icon: React.ReactNode; chip: string }> = {
  'Pending':     { label: 'Pending',     icon: <Circle className="w-3.5 h-3.5 text-gray-400" />,      chip: 'bg-gray-100 text-gray-500' },
  'In Progress': { label: 'In Progress', icon: <AlertCircle className="w-3.5 h-3.5 text-blue-500" />, chip: 'bg-blue-100 text-blue-700' },
  'For Review':  { label: 'For Review',  icon: <Eye className="w-3.5 h-3.5 text-amber-500" />,        chip: 'bg-amber-100 text-amber-700' },
  'Completed':   { label: 'Completed',   icon: <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />, chip: 'bg-green-100 text-green-700' },
};

const activityTypeDot: Record<string, string> = {
  upload:   'bg-blue-400',
  task:     'bg-green-400',
  resource: 'bg-purple-400',
  member:   'bg-amber-400',
  status:   'bg-orange-400',
  comment:  'bg-pink-400',
};

function OverviewTab({ projectId, onTabChange }: { projectId: number; onTabChange: (tab: string) => void }) {
  const navigate = useNavigate();

  const sections = paperByProject[projectId] ?? [];
  const filledSections = sections.filter(s => s.versions.length > 0);
  const continueSection = [...filledSections].reverse()[0] ?? null;
  const continueSectionId = continueSection?.id ?? sections[0]?.id;

  const tasks = (tasksByProject[projectId] ?? []).slice(0, 3);
  const activity = (activityByProject[projectId] ?? []).slice(0, 4);

  const totalTasks = (tasksByProject[projectId] ?? []).length;
  const doneTasks = (tasksByProject[projectId] ?? []).filter(t => t.status === 'Completed').length;

  return (
    <div className="space-y-5">

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Sections filled', value: `${filledSections.length}/${sections.length}`, sub: 'of paper', color: 'text-blue-600' },
          { label: 'Tasks done', value: `${doneTasks}/${totalTasks}`, sub: 'completed', color: 'text-green-600' },
          { label: 'Open comments', value: '4', sub: 'unresolved', color: 'text-amber-600' },
          { label: 'Team members', value: String(projects.find(p => p.id === projectId)?.members.length ?? 0), sub: 'collaborators', color: 'text-indigo-600' },
        ].map(stat => (
          <div key={stat.label} className="bg-white border border-gray-200 rounded-xl p-4">
            <p className={`text-2xl font-bold leading-none ${stat.color}`}>{stat.value}</p>
            <p className="text-[10px] text-gray-400 mt-1.5 font-medium uppercase tracking-wide">{stat.label}</p>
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
                  ? `${continueSection.versions[0].fileType} · v${continueSection.versions[0].versionNumber}`
                  : `Link · v${continueSection.versions[0].versionNumber}`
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
            <button
              onClick={() => onTabChange('paper')}
              className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-0.5 transition-colors"
            >
              View all <ChevronRight className="w-3 h-3" />
            </button>
          </div>
          {filledSections.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-xs text-gray-400">No sections uploaded yet.</p>
              <button onClick={() => onTabChange('paper')} className="mt-2 text-xs text-blue-600 hover:underline">
                Go to Paper tab →
              </button>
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
                      {v.type === 'link'
                        ? <Link2 className="w-3.5 h-3.5 text-indigo-400" />
                        : <FileText className="w-3.5 h-3.5 text-gray-400" />
                      }
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-800 font-medium truncate group-hover:text-blue-600 transition-colors">{s.title}</p>
                      <p className="text-xs text-gray-400">v{v.versionNumber} · {v.uploadedBy.split(' ')[0]} · {v.uploadedAt}</p>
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
            <button
              onClick={() => onTabChange('tasks')}
              className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-0.5 transition-colors"
            >
              View all <ChevronRight className="w-3 h-3" />
            </button>
          </div>
          {tasks.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-xs text-gray-400">No tasks yet.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {tasks.map(task => {
                const cfg = taskStatusConfig[task.status];
                return (
                  <div
                    key={task.id}
                    onClick={() => onTabChange('tasks')}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 cursor-pointer transition-colors"
                  >
                    <div className="flex-none">{cfg?.icon}</div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm truncate ${task.status === 'Completed' ? 'text-gray-400 line-through' : 'text-gray-800'}`}>
                        {task.title}
                      </p>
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
          <button
            onClick={() => onTabChange('activity')}
            className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-0.5 transition-colors"
          >
            View all <ChevronRight className="w-3 h-3" />
          </button>
        </div>
        <div className="divide-y divide-gray-50">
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
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  // Read initial tab from ?tab= query param
  const initialTab = new URLSearchParams(window.location.search).get('tab') ?? 'overview';
  const [activeTab, setActiveTab] = useState(initialTab);

  const project = projects.find(p => p.id === Number(id));

  if (!project) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500 mb-4">Project not found.</p>
          <button onClick={() => navigate('/projects')} className="text-sm text-blue-600 hover:underline">
            Back to Projects
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <TopNav onProfileClick={() => setIsProfileOpen(true)} />

      <main className="pt-16 max-w-7xl mx-auto px-4 sm:px-6 pb-20">

        {/* Back + header */}
        <div className="py-5 space-y-4">
          <button
            onClick={() => navigate('/projects')}
            className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-gray-600 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            All Projects
          </button>

          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1.5">
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${statusColors[project.status] ?? ''}`}>
                  {project.status}
                </span>
                <span className="text-xs text-gray-400">{project.field}</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-semibold text-gray-800 leading-snug">
                {project.title}
              </h1>
            </div>

            {/* Members */}
            <div className="flex items-center gap-2 flex-none">
              <div className="flex -space-x-2">
                {project.members.slice(0, 5).map(m => (
                  <div
                    key={m.name}
                    title={m.name}
                    className="w-7 h-7 rounded-full bg-indigo-100 border-2 border-white flex items-center justify-center"
                  >
                    <span className="text-[9px] font-semibold text-indigo-700">{m.initials}</span>
                  </div>
                ))}
              </div>
              <span className="text-xs text-gray-400 flex items-center gap-1">
                <Users className="w-3 h-3" />
                {project.members.length} · {project.leader.name.split(' ')[0]}
              </span>
            </div>
          </div>

          {/* Progress */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-gray-400">
              <span>{project.currentMilestone}</span>
              <span className="font-medium text-gray-600">{project.progress}%</span>
            </div>
            <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-500 rounded-full"
                style={{ width: `${project.progress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200 mb-6 overflow-x-auto gap-0">
          {navTabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                activeTab === key
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        {activeTab === 'overview'   && <OverviewTab projectId={project.id} onTabChange={setActiveTab} />}
        {activeTab === 'paper'      && <YourPaperTab projectId={project.id} />}
        {activeTab === 'resources'  && <ResourcesTab projectId={project.id} />}
        {activeTab === 'tasks'      && <TasksTab projectId={project.id} />}
        {activeTab === 'activity'   && <ActivityTab projectId={project.id} />}
      </main>

      <ProfileModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
    </div>
  );
}
