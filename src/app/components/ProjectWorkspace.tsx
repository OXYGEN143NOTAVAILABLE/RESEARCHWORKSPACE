import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import {
  ArrowLeft, Users, FileText, CheckSquare, Link2,
  Activity, Clock, ChevronRight, LayoutGrid,
} from 'lucide-react';
import { TopNav } from './TopNav';
import { ProfileModal } from './ProfileModal';
import { YourPaperTab } from './YourPaperTab';
import { ResourcesTab } from './ResourcesTab';
import { TasksTab } from './TasksTab';
import { ActivityTab } from './ActivityTab';
import { projects } from '../data/projects';
import { paperByProject } from '../data/paper';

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

const taskStatusColors: Record<string, string> = {
  'Pending':       'bg-gray-100 text-gray-500',
  'In Progress':   'bg-blue-100 text-blue-700',
  'For Review':    'bg-amber-100 text-amber-700',
  'Completed':     'bg-green-100 text-green-700',
};

// Static overview data per project — in a real app this comes from the DB
const overviewData: Record<number, {
  continueWorking: { title: string; section: string; lastOpened: string };
  recentPaper: Array<{ title: string; version: string; updatedBy: string; updatedAt: string }>;
  tasks: Array<{ title: string; assignee: string; initials: string; status: string; due: string }>;
  activity: Array<{ action: string; author: string; time: string }>;
}> = {
  1: {
    continueWorking: { title: 'Chapter 3 — Methodology', section: 'Your Paper', lastOpened: '2 hours ago' },
    recentPaper: [
      { title: 'Chapter 3 — Methodology', version: 'v4 · Current', updatedBy: 'Maria S.', updatedAt: '2h ago' },
      { title: 'Chapter 2 — Review of Literature', version: 'v3 · Current', updatedBy: 'Carlos R.', updatedAt: '3 days ago' },
      { title: 'Research Proposal', version: 'v2 · Current', updatedBy: 'Maria S.', updatedAt: '2 weeks ago' },
    ],
    tasks: [
      { title: 'Finalize CNN model training script', assignee: 'Maria Santos', initials: 'MS', status: 'In Progress', due: 'Mar 5' },
      { title: 'Collect dataset from parking lot B', assignee: 'Jana Lim', initials: 'JL', status: 'Pending', due: 'Mar 8' },
      { title: 'Review Chapter 2 revisions', assignee: 'Carlos Reyes', initials: 'CR', status: 'For Review', due: 'Mar 3' },
    ],
    activity: [
      { action: 'uploaded Chapter 3 v4', author: 'Maria S.', time: '2h ago' },
      { action: 'completed task: Set up Raspberry Pi nodes', author: 'David P.', time: 'Yesterday' },
      { action: 'added a resource: OpenCV documentation', author: 'Jana L.', time: '2 days ago' },
      { action: 'submitted Chapter 2 v3 for review', author: 'Carlos R.', time: '3 days ago' },
    ],
  },
  2: {
    continueWorking: { title: 'Data Collection — Week 6 Log', section: 'Resources', lastOpened: 'Yesterday' },
    recentPaper: [
      { title: 'Chapter 2 — Review of Literature', version: 'v2 · Current', updatedBy: 'Ana C.', updatedAt: 'Yesterday' },
      { title: 'Research Proposal', version: 'v1 · Current', updatedBy: 'Ben T.', updatedAt: '1 week ago' },
    ],
    tasks: [
      { title: 'Record embryo observations — Day 6', assignee: 'Ana Cruz', initials: 'AC', status: 'In Progress', due: 'Mar 4' },
      { title: 'Prepare microplastic solution sets', assignee: 'Ben Torres', initials: 'BT', status: 'Completed', due: 'Mar 1' },
      { title: 'Literature review — toxicity thresholds', assignee: 'Lea Mendoza', initials: 'LM', status: 'Pending', due: 'Mar 10' },
    ],
    activity: [
      { action: 'uploaded Chapter 2 v2', author: 'Ana C.', time: 'Yesterday' },
      { action: 'completed task: Prepare microplastic solution sets', author: 'Ben T.', time: '2 days ago' },
      { action: 'added resource: Toxicity reference table', author: 'Lea M.', time: '4 days ago' },
    ],
  },
  3: {
    continueWorking: { title: 'Chapter 4 — Results & Discussion', section: 'Your Paper', lastOpened: '3 days ago' },
    recentPaper: [
      { title: 'Chapter 4 — Results & Discussion', version: 'v2 · Current', updatedBy: 'Sofia R.', updatedAt: '3 days ago' },
      { title: 'Chapter 3 — Methodology', version: 'v3 · Current', updatedBy: 'Maria S.', updatedAt: '1 week ago' },
      { title: 'Chapter 1 — Introduction', version: 'v2 · Current', updatedBy: 'Kai N.', updatedAt: '2 weeks ago' },
    ],
    tasks: [
      { title: 'Write discussion section for Chapter 4', assignee: 'Sofia Ramos', initials: 'SR', status: 'In Progress', due: 'Mar 6' },
      { title: 'Statistical analysis — SPSS run', assignee: 'Luis Tan', initials: 'LT', status: 'Completed', due: 'Feb 28' },
      { title: 'Proofread Chapter 3', assignee: 'Trisha Go', initials: 'TG', status: 'For Review', due: 'Mar 4' },
    ],
    activity: [
      { action: 'uploaded Chapter 4 v2', author: 'Sofia R.', time: '3 days ago' },
      { action: 'completed SPSS analysis', author: 'Luis T.', time: '4 days ago' },
      { action: 'submitted Chapter 3 for review', author: 'Trisha G.', time: '5 days ago' },
      { action: 'member joined the project', author: 'Kai N.', time: '2 weeks ago' },
    ],
  },
  4: {
    continueWorking: { title: 'Research Proposal', section: 'Your Paper', lastOpened: '1 week ago' },
    recentPaper: [
      { title: 'Research Proposal', version: 'v1 · Draft', updatedBy: 'Marco V.', updatedAt: '1 week ago' },
    ],
    tasks: [
      { title: 'Draft research proposal introduction', assignee: 'Marco Villanueva', initials: 'MV', status: 'In Progress', due: 'Mar 15' },
      { title: 'Gather related literature', assignee: 'Issa Bautista', initials: 'IB', status: 'Pending', due: 'Mar 20' },
    ],
    activity: [
      { action: 'created the project', author: 'Marco V.', time: '1 week ago' },
      { action: 'invited Issa Bautista', author: 'Marco V.', time: '1 week ago' },
      { action: 'uploaded Research Proposal v1', author: 'Marco V.', time: '6 days ago' },
    ],
  },
  5: {
    continueWorking: { title: 'Final Manuscript', section: 'Your Paper', lastOpened: '2 weeks ago' },
    recentPaper: [
      { title: 'Final Manuscript', version: 'v1 · Current', updatedBy: 'Nadia F.', updatedAt: '2 weeks ago' },
      { title: 'Chapter 5 — Conclusions', version: 'v2 · Current', updatedBy: 'Renz D.', updatedAt: '3 weeks ago' },
      { title: 'References', version: 'v3 · Current', updatedBy: 'Camille O.', updatedAt: '3 weeks ago' },
    ],
    tasks: [
      { title: 'Submit final manuscript for binding', assignee: 'Nadia Flores', initials: 'NF', status: 'Completed', due: 'Feb 20' },
      { title: 'Format references — APA 7th ed.', assignee: 'Camille Ong', initials: 'CO', status: 'Completed', due: 'Feb 18' },
    ],
    activity: [
      { action: 'uploaded Final Manuscript v1', author: 'Nadia F.', time: '2 weeks ago' },
      { action: 'marked project as Completed', author: 'Nadia F.', time: '2 weeks ago' },
      { action: 'submitted Chapter 5 for review', author: 'Renz D.', time: '3 weeks ago' },
    ],
  },
  6: {
    continueWorking: { title: 'Chapter 2 — Review of Literature', section: 'Your Paper', lastOpened: '3 weeks ago' },
    recentPaper: [
      { title: 'Chapter 2 — Review of Literature', version: 'v1 · Draft', updatedBy: 'Jolo C.', updatedAt: '3 weeks ago' },
      { title: 'Research Proposal', version: 'v2 · Current', updatedBy: 'Rina D.', updatedAt: '1 month ago' },
    ],
    tasks: [
      { title: 'Resume literature review', assignee: 'Rina dela Cruz', initials: 'RC', status: 'Pending', due: 'TBD' },
      { title: 'Contact school for app testing clearance', assignee: 'Jolo Castillo', initials: 'JC', status: 'Pending', due: 'TBD' },
    ],
    activity: [
      { action: 'put project On Hold', author: 'Jolo C.', time: '3 weeks ago' },
      { action: 'uploaded Chapter 2 v1', author: 'Jolo C.', time: '3 weeks ago' },
      { action: 'Maria Santos joined the project', author: 'Jolo C.', time: '1 month ago' },
    ],
  },
};

function OverviewTab({ projectId }: { projectId: number }) {
  const navigate = useNavigate();
  const data = overviewData[projectId];
  if (!data) return null;

  // Find the most recently updated filled section for Continue Working
  const sections = paperByProject[projectId] ?? [];
  const continueSectionId = [...sections].reverse().find(s => s.versions.length > 0)?.id ?? sections[0]?.id;

  return (
    <div className="space-y-5">
      {/* Continue Working */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center flex-none">
            <Clock className="w-4 h-4 text-blue-500" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-0.5">Continue Working</p>
            <p className="text-sm font-medium text-gray-800 truncate">{data.continueWorking.title}</p>
            <p className="text-xs text-gray-400">{data.continueWorking.section} · last opened {data.continueWorking.lastOpened}</p>
          </div>
        </div>
        <button
          onClick={() => continueSectionId && navigate(`/project/${projectId}/paper/${continueSectionId}`)}
          className="flex-none px-3 py-1.5 text-xs font-medium text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors whitespace-nowrap"
        >
          Continue
        </button>
      </div>

      {/* Two-column content */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* Recent paper items */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-gray-100">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Your Paper</p>
            <button className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-0.5">
              View all <ChevronRight className="w-3 h-3" />
            </button>
          </div>
          <div className="divide-y divide-gray-50">
            {data.recentPaper.map((item, i) => (
              <div key={i} className="flex items-center justify-between px-4 py-3 hover:bg-gray-50 cursor-pointer transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="w-4 h-4 text-gray-300 flex-none" />
                  <div className="min-w-0">
                    <p className="text-sm text-gray-800 font-medium truncate">{item.title}</p>
                    <p className="text-xs text-gray-400">{item.version} · {item.updatedBy}</p>
                  </div>
                </div>
                <span className="text-[10px] text-gray-400 flex-none ml-2">{item.updatedAt}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Tasks */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-gray-100">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Current Tasks</p>
            <button className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-0.5">
              View all <ChevronRight className="w-3 h-3" />
            </button>
          </div>
          <div className="divide-y divide-gray-50">
            {data.tasks.map((task, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 cursor-pointer transition-colors">
                <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center flex-none">
                  <span className="text-[8px] font-semibold text-gray-500">{task.initials}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-800 truncate">{task.title}</p>
                  <p className="text-xs text-gray-400">{task.assignee} · due {task.due}</p>
                </div>
                <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full flex-none ${taskStatusColors[task.status] ?? 'bg-gray-100 text-gray-500'}`}>
                  {task.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Activity */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="px-4 pt-4 pb-3 border-b border-gray-100">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Recent Activity</p>
        </div>
        <div className="divide-y divide-gray-50">
          {data.activity.map((item, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3">
              <div className="w-1.5 h-1.5 rounded-full bg-gray-300 flex-none" />
              <p className="text-sm text-gray-600 flex-1">
                <span className="font-medium text-gray-800">{item.author}</span> {item.action}
              </p>
              <span className="text-[10px] text-gray-400 flex-none">{item.time}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function PlaceholderTab({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center mb-4">
        <FileText className="w-5 h-5 text-gray-400" />
      </div>
      <h3 className="font-medium text-gray-700 mb-1">{label}</h3>
      <p className="text-sm text-gray-400 max-w-xs">Coming in the next build step.</p>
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
        {activeTab === 'overview'   && <OverviewTab projectId={project.id} />}
        {activeTab === 'paper'      && <YourPaperTab projectId={project.id} />}
        {activeTab === 'resources'  && <ResourcesTab projectId={project.id} />}
        {activeTab === 'tasks'      && <TasksTab projectId={project.id} />}
        {activeTab === 'activity'   && <ActivityTab projectId={project.id} />}
        {activeTab !== 'overview' && activeTab !== 'paper' && activeTab !== 'resources' && activeTab !== 'tasks' && activeTab !== 'activity' && (
          <PlaceholderTab label={navTabs.find(t => t.key === activeTab)?.label ?? ''} />
        )}
      </main>

      <ProfileModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
    </div>
  );
}
