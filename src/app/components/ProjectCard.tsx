import React from 'react';
import { Users, CheckSquare, Clock } from 'lucide-react';
import { ResearchProject } from '../data/projects';

interface ProjectCardProps {
  project: ResearchProject;
  onClick: () => void;
}

const fieldGradients: Record<string, string> = {
  'Computer Science':    'from-blue-500 to-indigo-600',
  'Biology':             'from-emerald-500 to-green-600',
  'Psychology':          'from-purple-500 to-violet-600',
  'Engineering':         'from-orange-500 to-amber-600',
  'Environmental Science': 'from-teal-500 to-cyan-600',
  'Education':           'from-rose-400 to-pink-500',
};

const statusConfig: Record<string, { dot: string; label: string; bg: string; text: string }> = {
  Active:    { dot: 'bg-green-400',  label: 'Active',    bg: 'bg-green-50',  text: 'text-green-700' },
  Planning:  { dot: 'bg-blue-400',   label: 'Planning',  bg: 'bg-blue-50',   text: 'text-blue-700'  },
  'On Hold': { dot: 'bg-amber-400',  label: 'On Hold',   bg: 'bg-amber-50',  text: 'text-amber-700' },
  Completed: { dot: 'bg-gray-400',   label: 'Completed', bg: 'bg-gray-100',  text: 'text-gray-600'  },
};

const progressBarColor: Record<string, string> = {
  Active:    'bg-blue-500',
  Planning:  'bg-blue-400',
  'On Hold': 'bg-amber-400',
  Completed: 'bg-green-500',
};

export function ProjectCard({ project, onClick }: ProjectCardProps) {
  const gradient = fieldGradients[project.field] ?? 'from-blue-400 to-indigo-500';
  const status = statusConfig[project.status] ?? statusConfig['Active'];
  const barColor = progressBarColor[project.status] ?? 'bg-blue-500';
  const visibleMembers = project.members.slice(0, 4);
  const overflow = project.members.length - visibleMembers.length;

  return (
    <div
      onClick={onClick}
      className="relative bg-white border border-gray-200 rounded-xl overflow-hidden cursor-pointer transition-all hover:shadow-md hover:border-gray-300 group flex flex-col"
    >
      {/* Top band */}
      <div className={`relative h-[112px] bg-gradient-to-br ${gradient} flex items-center justify-center flex-none`}>
        {/* Decorative circles */}
        <div className="absolute -top-6 -right-6 w-28 h-28 rounded-full bg-white/10" />
        <div className="absolute -bottom-4 -left-4 w-20 h-20 rounded-full bg-white/10" />

        {/* Project initials */}
        <div className="relative w-14 h-14 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center backdrop-blur-sm">
          <span className="text-white font-bold text-lg tracking-tight">
            {project.title.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase()}
          </span>
        </div>

        {/* Status badge */}
        <div className={`absolute top-3 left-3 flex items-center gap-1.5 px-2 py-1 rounded-full ${status.bg} ${status.text}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
          <span className="text-[10px] font-semibold">{status.label}</span>
        </div>

        {/* Field badge */}
        <div className="absolute top-3 right-3 px-2 py-1 rounded-full bg-black/20 backdrop-blur-sm">
          <span className="text-[10px] font-medium text-white/90">{project.field}</span>
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-col flex-1 p-4 gap-3">
        <div>
          <h3 className="font-semibold text-gray-800 text-sm leading-snug line-clamp-2 mb-1.5">
            {project.title}
          </h3>
          <p className="text-xs text-gray-400 line-clamp-2 leading-relaxed">
            {project.description}
          </p>
        </div>

        {/* Milestone */}
        <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
          <CheckSquare className="w-3 h-3 text-gray-400 flex-none" />
          <span className="truncate">{project.currentMilestone}</span>
        </div>

        {/* Progress */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-gray-400">
              {project.taskStats.completed}/{project.taskStats.total} tasks
            </span>
            <span className="text-sm font-semibold text-muted-foreground">{project.progress == null ? 'Progress not set' : `${project.progress}%`}</span>
          </div>
          {project.progress != null && <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${barColor}`}
              style={{ width: `${project.progress}%` }}
            />
          </div>}
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between px-4 pb-4 flex-none">
        {/* Member avatars */}
        <div className="flex items-center">
          <div className="flex -space-x-2">
            {visibleMembers.map((m) => (
              <div
                key={m.name}
                title={m.name}
                className="w-6 h-6 rounded-full bg-gray-200 border-2 border-white flex items-center justify-center"
              >
                <span className="text-[8px] font-semibold text-gray-600">{m.initials}</span>
              </div>
            ))}
            {overflow > 0 && (
              <div className="w-6 h-6 rounded-full bg-gray-100 border-2 border-white flex items-center justify-center">
                <span className="text-[8px] font-semibold text-gray-500">+{overflow}</span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-1 ml-2">
            <Users className="w-2.5 h-2.5 text-gray-300" />
            <span className="text-[10px] text-gray-400">{project.members.length}</span>
          </div>
        </div>

        {/* Last updated */}
        <div className="flex items-center gap-1 text-[10px] text-gray-400">
          <Clock className="w-2.5 h-2.5" />
          <span>{project.lastUpdated}</span>
        </div>
      </div>
    </div>
  );
}
