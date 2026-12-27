import React from 'react';
import { useNavigate } from 'react-router';
import { ArrowRight, BookOpen, CheckSquare, FileText, TrendingUp, Clock, ChevronRight, Activity } from 'lucide-react';
import { TopNav } from './TopNav';
import { ProfileModal } from './ProfileModal';
import { projects, MY_STUDENT } from '../data/projects';
import { tasksByProject } from '../data/tasks';
import { paperByProject } from '../data/paper';
import { activityByProject } from '../data/activity';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

const today = new Date().toLocaleDateString('en-US', {
  weekday: 'long', month: 'long', day: 'numeric',
});

const statusColors: Record<string, string> = {
  Active:    'bg-green-100 text-green-700',
  Planning:  'bg-blue-100 text-blue-700',
  'On Hold': 'bg-amber-100 text-amber-700',
  Completed: 'bg-gray-100 text-gray-600',
};

const fieldGradients: Record<string, string> = {
  'Computer Science':      'from-blue-400 to-indigo-500',
  'Biology':               'from-green-400 to-teal-500',
  'Psychology':            'from-purple-400 to-pink-500',
  'Engineering':           'from-orange-400 to-amber-500',
  'Environmental Science': 'from-emerald-400 to-green-600',
  'Education':             'from-rose-400 to-pink-500',
};

export function HomePage() {
  const navigate = useNavigate();
  const [isProfileOpen, setIsProfileOpen] = React.useState(false);

  const myProjects = projects.filter(p =>
    p.members.some(m => m.name === MY_STUDENT.name)
  );

  const activeProjects = myProjects.filter(p => p.status === 'Active').length;

  const pendingTasks = myProjects.reduce((sum, p) => {
    const tasks = tasksByProject[p.id] ?? [];
    return sum + tasks.filter(t => t.status !== 'Completed').length;
  }, 0);

  const sectionsFilled = myProjects.reduce((sum, p) => {
    const sections = paperByProject[p.id] ?? [];
    return sum + sections.filter(s => s.versions.length > 0).length;
  }, 0);

  // Most recent non-completed project for "Continue Working"
  const continueProject = myProjects.find(p => p.status === 'Active') ?? myProjects[0];

  // Recent activity from my projects (latest 5 across all)
  const recentActivity = myProjects
    .flatMap(p => (activityByProject[p.id] ?? []).slice(0, 3).map(a => ({ ...a, projectTitle: p.title, projectId: p.id })))
    .slice(0, 5);

  return (
    <div className="min-h-screen bg-gray-50">
      <TopNav onProfileClick={() => setIsProfileOpen(true)} />

      <main className="pt-20 pb-24 px-4 sm:px-6 max-w-5xl mx-auto">
        <div className="space-y-6">

          {/* Greeting */}
          <div className="pt-2">
            <p className="text-xs text-gray-400 mb-0.5">{today}</p>
            <h1 className="text-2xl sm:text-3xl font-semibold text-gray-800">
              {greeting()}, {MY_STUDENT.name.split(' ')[0]}
            </h1>
            <p className="text-sm text-gray-400 mt-1">
              You have <span className="font-medium text-gray-600">{pendingTasks} open tasks</span> across your active projects.
            </p>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            {[
              { label: 'Active Projects', value: activeProjects, icon: <TrendingUp className="w-4 h-4" />, color: 'bg-blue-50 text-blue-500' },
              { label: 'Open Tasks',       value: pendingTasks,    icon: <CheckSquare className="w-4 h-4" />, color: 'bg-amber-50 text-amber-500' },
              { label: 'Paper Sections',  value: sectionsFilled,  icon: <FileText className="w-4 h-4" />,    color: 'bg-purple-50 text-purple-500' },
            ].map(stat => (
              <div key={stat.label} className="bg-white border border-gray-200 rounded-xl p-4">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center mb-3 ${stat.color}`}>
                  {stat.icon}
                </div>
                <p className="text-2xl font-bold text-gray-800">{stat.value}</p>
                <p className="text-xs text-gray-400 mt-0.5">{stat.label}</p>
              </div>
            ))}
          </div>

          {/* Continue Working */}
          {continueProject && (
            <div
              onClick={() => navigate(`/project/${continueProject.id}`)}
              className="bg-white border border-gray-200 rounded-xl p-4 flex items-center gap-4 cursor-pointer hover:shadow-sm hover:border-gray-300 transition-all group"
            >
              <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${fieldGradients[continueProject.field] ?? 'from-gray-400 to-gray-600'} flex items-center justify-center flex-none`}>
                <Clock className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-0.5">Continue Working</p>
                <p className="text-sm font-semibold text-gray-800 truncate">{continueProject.title}</p>
                <p className="text-xs text-gray-400">{continueProject.field} · {continueProject.progress}% complete</p>
              </div>
              <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-blue-500 group-hover:translate-x-0.5 transition-all flex-none" />
            </div>
          )}

          {/* My Projects */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-gray-700">My Projects</h2>
              <button
                onClick={() => navigate('/projects')}
                className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 transition-colors"
              >
                View all <ChevronRight className="w-3 h-3" />
              </button>
            </div>

            <div className="space-y-2">
              {myProjects.slice(0, 4).map(project => {
                const tasks = tasksByProject[project.id] ?? [];
                const done = tasks.filter(t => t.status === 'Completed').length;
                const grad = fieldGradients[project.field] ?? 'from-gray-400 to-gray-600';
                return (
                  <div
                    key={project.id}
                    onClick={() => navigate(`/project/${project.id}`)}
                    className="bg-white border border-gray-200 rounded-xl px-4 py-3.5 flex items-center gap-3 cursor-pointer hover:shadow-sm hover:border-gray-300 transition-all group"
                  >
                    {/* Color dot */}
                    <div className={`w-2 h-8 rounded-full bg-gradient-to-b ${grad} flex-none`} />

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <p className="text-sm font-medium text-gray-800 truncate">{project.title}</p>
                        <span className={`hidden sm:inline-block flex-none text-[10px] font-medium px-1.5 py-0.5 rounded-full ${statusColors[project.status] ?? ''}`}>
                          {project.status}
                        </span>
                      </div>
                      <p className="text-xs text-gray-400">{project.currentMilestone}</p>
                    </div>

                    {/* Progress */}
                    <div className="flex-none text-right hidden sm:block">
                      <p className="text-xs font-semibold text-gray-600">{project.progress}%</p>
                      {tasks.length > 0 && (
                        <p className="text-[10px] text-gray-400">{done}/{tasks.length} tasks</p>
                      )}
                    </div>

                    {/* Progress bar narrow */}
                    <div className="flex-none w-16 hidden md:block">
                      <div className="h-1 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-400 rounded-full"
                          style={{ width: `${project.progress}%` }}
                        />
                      </div>
                    </div>

                    <ChevronRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-blue-400 transition-colors flex-none" />
                  </div>
                );
              })}
            </div>

            {myProjects.length > 4 && (
              <button
                onClick={() => navigate('/projects')}
                className="w-full mt-2 py-3 text-xs text-gray-500 hover:text-blue-600 transition-colors text-center border border-dashed border-gray-200 rounded-xl hover:border-blue-200 hover:bg-blue-50"
              >
                +{myProjects.length - 4} more projects
              </button>
            )}
          </div>

          {/* Recent Activity */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Activity className="w-3.5 h-3.5 text-gray-400" />
              <h2 className="text-sm font-semibold text-gray-700">Recent Activity</h2>
            </div>
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              {recentActivity.length > 0 ? (
                <div className="divide-y divide-gray-50">
                  {recentActivity.map((entry, i) => (
                    <div
                      key={i}
                      onClick={() => navigate(`/project/${entry.projectId}`)}
                      className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors cursor-pointer"
                    >
                      <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center flex-none">
                        <span className="text-[8px] font-semibold text-indigo-700">{entry.initials}</span>
                      </div>
                      <p className="flex-1 text-sm text-gray-600 min-w-0">
                        <span className="font-medium text-gray-800">{entry.author.split(' ')[0]}</span>
                        {' '}{entry.action}
                        {entry.detail && <span className="text-gray-700"> · {entry.detail}</span>}
                      </p>
                      <div className="flex-none text-right">
                        <p className="text-[10px] text-gray-400">{entry.time}</p>
                        <p className="text-[10px] text-blue-400 truncate max-w-[80px]">{entry.projectTitle.split(' ').slice(0, 2).join(' ')}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-10 text-center">
                  <p className="text-sm text-gray-400">No recent activity yet.</p>
                </div>
              )}
            </div>
          </div>

          {/* Quick links */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => navigate('/projects')}
              className="bg-white border border-gray-200 rounded-xl p-4 flex items-center gap-3 hover:shadow-sm hover:border-gray-300 transition-all text-left group"
            >
              <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center flex-none">
                <BookOpen className="w-4 h-4 text-blue-500" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-800">All Projects</p>
                <p className="text-xs text-gray-400">{projects.length} total</p>
              </div>
            </button>
            <button
              onClick={() => continueProject && navigate(`/project/${continueProject.id}?tab=tasks`)}
              className="bg-white border border-gray-200 rounded-xl p-4 flex items-center gap-3 hover:shadow-sm hover:border-gray-300 transition-all text-left group"
            >
              <div className="w-9 h-9 rounded-lg bg-amber-50 flex items-center justify-center flex-none">
                <CheckSquare className="w-4 h-4 text-amber-500" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-800">Open Tasks</p>
                <p className="text-xs text-gray-400">{pendingTasks} pending</p>
              </div>
            </button>
          </div>

        </div>
      </main>

      <ProfileModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
    </div>
  );
}
