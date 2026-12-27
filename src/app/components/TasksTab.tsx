import React, { useState } from 'react';
import { CheckCircle2, Circle, Clock, AlertCircle, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { tasksByProject, Task, TaskStatus } from '../data/tasks';

const STATUS_FILTERS: Array<{ key: TaskStatus | ''; label: string }> = [
  { key: '',           label: 'All' },
  { key: 'Pending',    label: 'Pending' },
  { key: 'In Progress', label: 'In Progress' },
  { key: 'For Review', label: 'For Review' },
  { key: 'Completed',  label: 'Completed' },
];

const statusConfig: Record<TaskStatus, {
  icon: React.ReactNode;
  chip: string;
  next: TaskStatus;
  nextLabel: string;
}> = {
  'Pending':     { icon: <Circle className="w-4 h-4 text-gray-300" />,           chip: 'bg-gray-100 text-gray-500',   next: 'In Progress', nextLabel: 'Start' },
  'In Progress': { icon: <Clock className="w-4 h-4 text-blue-400" />,            chip: 'bg-blue-50 text-blue-600',    next: 'For Review',  nextLabel: 'Submit' },
  'For Review':  { icon: <AlertCircle className="w-4 h-4 text-amber-400" />,     chip: 'bg-amber-50 text-amber-600',  next: 'Completed',   nextLabel: 'Approve' },
  'Completed':   { icon: <CheckCircle2 className="w-4 h-4 text-green-500" />,    chip: 'bg-green-50 text-green-600',  next: 'Pending',     nextLabel: 'Reopen' },
};

const priorityConfig: Record<string, string> = {
  High:   'bg-red-50 text-red-500',
  Medium: 'bg-amber-50 text-amber-600',
  Low:    'bg-gray-100 text-gray-500',
};

const TaskRow = React.forwardRef<HTMLDivElement, { task: Task; onStatusChange: (id: number, next: TaskStatus) => void }>(
  ({ task, onStatusChange }, ref) => {
  const cfg = statusConfig[task.status];

  return (
    <motion.div
      ref={ref}
      layout
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.15 }}
      className={`flex items-start gap-3 px-4 py-3 border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors group ${task.status === 'Completed' ? 'opacity-60' : ''}`}
    >
      {/* Status toggle icon */}
      <button
        onClick={() => onStatusChange(task.id, cfg.next)}
        className="mt-0.5 flex-none hover:scale-110 transition-transform"
        title={cfg.nextLabel}
      >
        {cfg.icon}
      </button>

      {/* Title + meta */}
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-medium leading-snug ${task.status === 'Completed' ? 'line-through text-gray-400' : 'text-gray-800'}`}>
          {task.title}
        </p>
        {task.description && (
          <p className="text-xs text-gray-400 mt-0.5">{task.description}</p>
        )}
        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          <span className="text-[10px] text-gray-400">Due {task.due}</span>
        </div>
      </div>

      {/* Right side: priority + status chip + assignee */}
      <div className="flex items-center gap-2 flex-none">
        <span className={`hidden sm:inline-block text-[10px] font-medium px-1.5 py-0.5 rounded ${priorityConfig[task.priority]}`}>
          {task.priority}
        </span>
        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap ${cfg.chip}`}>
          {task.status}
        </span>
        <div
          title={task.assignee}
          className="w-6 h-6 rounded-full bg-indigo-100 border border-white flex items-center justify-center flex-none"
        >
          <span className="text-[8px] font-semibold text-indigo-700">{task.initials}</span>
        </div>
      </div>
    </motion.div>
  );
});
TaskRow.displayName = 'TaskRow';

export function TasksTab({ projectId }: { projectId: number }) {
  const [tasks, setTasks] = useState<Task[]>(tasksByProject[projectId] ?? []);
  const [filterStatus, setFilterStatus] = useState<TaskStatus | ''>('');

  const filtered = filterStatus ? tasks.filter(t => t.status === filterStatus) : tasks;

  const counts = STATUS_FILTERS.reduce<Record<string, number>>((acc, f) => {
    acc[f.key] = f.key === '' ? tasks.length : tasks.filter(t => t.status === f.key).length;
    return acc;
  }, {});

  const completedCount = tasks.filter(t => t.status === 'Completed').length;
  const pct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const handleStatusChange = (id: number, next: TaskStatus) => {
    setTasks(prev => prev.map(t => t.id === id ? { ...t, status: next } : t));
    const label: Record<TaskStatus, string> = {
      'In Progress': 'Task started',
      'For Review':  'Submitted for review',
      'Completed':   'Task completed',
      'Pending':     'Task reopened',
    };
    toast.success(label[next]);
  };

  return (
    <div className="space-y-4">
      {/* Progress summary */}
      <div className="bg-white border border-gray-200 rounded-xl px-4 py-3 flex items-center gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex justify-between text-xs text-gray-500 mb-1.5">
            <span className="font-medium">{completedCount} of {tasks.length} tasks completed</span>
            <span className="font-semibold text-gray-700">{pct}%</span>
          </div>
          <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-blue-500 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
            />
          </div>
        </div>
        <button
          onClick={() => toast.info('Add task coming soon.')}
          className="flex-none flex items-center gap-1.5 text-xs font-medium text-blue-600 border border-blue-200 rounded-lg px-3 py-1.5 hover:bg-blue-50 transition-colors"
        >
          <Plus className="w-3 h-3" /> Add Task
        </button>
      </div>

      {/* Status filter */}
      <div className="flex gap-2 flex-wrap">
        {STATUS_FILTERS.map(({ key, label }) => {
          const isActive = filterStatus === key;
          const count = counts[key] ?? 0;
          if (key !== '' && count === 0) return null;
          return (
            <button
              key={key}
              onClick={() => setFilterStatus(isActive && key !== '' ? '' : key as TaskStatus | '')}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all border whitespace-nowrap ${
                isActive ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
              }`}
            >
              {label}
              <span className={`ml-1.5 text-[10px] ${isActive ? 'opacity-70' : 'text-gray-400'}`}>{count}</span>
            </button>
          );
        })}
      </div>

      {/* Task list */}
      {filtered.length > 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <AnimatePresence mode="popLayout">
            {filtered.map(task => (
              <TaskRow key={task.id} task={task} onStatusChange={handleStatusChange} />
            ))}
          </AnimatePresence>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center mb-4">
            <CheckCircle2 className="w-5 h-5 text-gray-400" />
          </div>
          <p className="font-medium text-gray-700 mb-1">No tasks yet</p>
          <p className="text-sm text-gray-400 max-w-xs">Add tasks to track your team's research work and progress.</p>
        </div>
      )}
    </div>
  );
}
