import React from 'react';
import { useParams, useNavigate } from 'react-router';
import { ArrowLeft, Users, CheckSquare, BookOpen, Link2, Activity } from 'lucide-react';
import { TopNav } from './TopNav';
import { ProfileModal } from './ProfileModal';
import { projects } from '../data/projects';

const navTabs = [
  { key: 'overview',   label: 'Overview',    icon: BookOpen },
  { key: 'paper',      label: 'Your Paper',  icon: BookOpen },
  { key: 'tasks',      label: 'Tasks',       icon: CheckSquare },
  { key: 'resources',  label: 'Resources',   icon: Link2 },
  { key: 'activity',   label: 'Activity',    icon: Activity },
];

const statusColors: Record<string, string> = {
  Active:    'bg-green-100 text-green-700',
  Planning:  'bg-blue-100 text-blue-700',
  'On Hold': 'bg-amber-100 text-amber-700',
  Completed: 'bg-gray-100 text-gray-600',
};

export function ProjectWorkspace() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [isProfileOpen, setIsProfileOpen] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState('overview');

  const project = projects.find(p => p.id === Number(id));

  if (!project) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500 mb-4">Project not found.</p>
          <button onClick={() => navigate('/')} className="text-sm text-blue-600 hover:underline">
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

        {/* Back + project header */}
        <div className="py-5 space-y-4">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-gray-600 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            All Projects
          </button>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${statusColors[project.status] ?? ''}`}>
                  {project.status}
                </span>
                <span className="text-xs text-gray-400">{project.field}</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-semibold text-gray-800 leading-snug">
                {project.title}
              </h1>
              <p className="text-sm text-gray-400 mt-1">{project.description}</p>
            </div>

            {/* Member stack */}
            <div className="flex items-center gap-3 flex-none">
              <div className="flex -space-x-2">
                {project.members.slice(0, 5).map(m => (
                  <div
                    key={m.name}
                    title={m.name}
                    className="w-8 h-8 rounded-full bg-indigo-100 border-2 border-white flex items-center justify-center"
                  >
                    <span className="text-[10px] font-semibold text-indigo-700">{m.initials}</span>
                  </div>
                ))}
              </div>
              <div className="text-xs text-gray-400 flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                {project.members.length} members · led by {project.leader.name.split(' ')[0]}
              </div>
            </div>
          </div>

          {/* Progress bar */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs text-gray-400">
              <span>{project.taskStats.completed}/{project.taskStats.total} tasks completed</span>
              <span className="font-medium text-gray-600">{project.progress}%</span>
            </div>
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-500 rounded-full transition-all"
                style={{ width: `${project.progress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Tab bar */}
        <div className="flex gap-1 border-b border-gray-200 mb-6 overflow-x-auto">
          {navTabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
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

        {/* Tab placeholder content */}
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-16 h-16 rounded-2xl bg-gray-100 flex items-center justify-center mb-5">
            {React.createElement(navTabs.find(t => t.key === activeTab)?.icon ?? BookOpen, {
              className: 'w-8 h-8 text-gray-400',
            })}
          </div>
          <h3 className="font-semibold text-gray-700 mb-1.5 capitalize">{activeTab} — coming next</h3>
          <p className="text-sm text-gray-400 max-w-xs">
            This section is part of the next build step.
          </p>
        </div>
      </main>

      <ProfileModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
    </div>
  );
}
