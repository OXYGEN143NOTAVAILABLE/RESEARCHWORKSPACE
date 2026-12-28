import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CheckCircle2, Circle, Clock, AlertCircle, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { Task, TaskStatus } from '../data/tasks';
import { useTasks } from '../context/AppStore';
import { useCurrentUser } from '../context/CurrentUser';
import { recordActivity as logActivity } from '../utils/api';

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

const TaskRow = React.forwardRef<HTMLDivElement, { task: Task; projectId: number; highlighted: boolean; onStatusChange: (id: number, next: TaskStatus) => void }>(
  ({ task, projectId, highlighted, onStatusChange }, ref) => {
  const cfg = statusConfig[task.status];

  return (
    <motion.div
      ref={ref}
      id={`project-task-${task.id}`}
      tabIndex={highlighted ? -1 : undefined}
      layout
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.15 }}
      className={`flex items-start gap-3 px-4 py-3 border-b border-border last:border-0 hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${highlighted ? 'bg-accent' : ''}`}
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
          <p className="mt-0.5 whitespace-pre-wrap wrap-anywhere text-sm text-muted-foreground">{task.description}</p>
        )}
        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          <span className="text-sm text-muted-foreground">{task.due === 'No due date' ? task.due : `Due ${task.due}`} · {task.assignee}</span>
        </div>
        {task.paperSource && <Link
          to={`/project/${projectId}/paper/${encodeURIComponent(task.paperSource.sectionId)}${task.paperSource.commentId ? `?comment=${encodeURIComponent(task.paperSource.commentId)}` : ''}`}
          className="mt-1 inline-flex min-h-11 items-center rounded-md text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
        >{task.paperSource.commentId ? 'View comment' : 'View paper section'}: {task.paperSource.sectionTitle}</Link>}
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

const PRIORITIES = ['Low', 'Medium', 'High'] as const;

const defaultNewTask: { title: string; priority: Task['priority']; due: string } = { title: '', priority: 'Medium', due: '' };

export function TasksTab({ projectId }: { projectId: number }) {
  const [tasks, setTasks] = useTasks(projectId);
  const [search] = useSearchParams();
  const linkedId = search.get('task');
  const linkedTask = tasks.find(task => String(task.id) === linkedId);
  const [filterStatus, setFilterStatus] = useState<TaskStatus | ''>('');
  const [addingTask, setAddingTask] = useState(false);
  const [newTask, setNewTask] = useState(defaultNewTask);
  const [savingTask, setSavingTask] = useState(false);
  const currentUser = useCurrentUser();

  const filtered = filterStatus ? tasks.filter(t => t.status === filterStatus || String(t.id) === linkedId) : tasks;
  useEffect(() => {
    if (!linkedTask) return;
    const target = document.getElementById(`project-task-${linkedTask.id}`);
    target?.scrollIntoView({ block: 'nearest' });
    target?.focus({ preventScroll: true });
  }, [linkedTask?.id]);

  const counts = STATUS_FILTERS.reduce<Record<string, number>>((acc, f) => {
    acc[f.key] = f.key === '' ? tasks.length : tasks.filter(t => t.status === f.key).length;
    return acc;
  }, {});

  const completedCount = tasks.filter(t => t.status === 'Completed').length;
  const pct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const handleAddTask = async () => {
    if (!newTask.title.trim() || savingTask) return;
    const task: Task = {
      id: Date.now(),
      title: newTask.title.trim(),
      assignee: currentUser.name,
      initials: currentUser.initials,
      status: 'Pending',
      due: newTask.due || 'No due date',
      priority: newTask.priority,
    };
    setSavingTask(true);
    try {
      await setTasks(prev => [...prev, task]);
      setNewTask(defaultNewTask);
      setAddingTask(false);
      toast.success('Task added');
      void logActivity(projectId, { type: 'task', author: currentUser.name, initials: currentUser.initials, action: 'added a task', detail: task.title });
    } catch {
      // The workspace store reports failed saves; keep the form open.
    } finally {
      setSavingTask(false);
    }
  };

  const handleStatusChange = async (id: number, next: TaskStatus) => {
    const task = tasks.find(t => t.id === id);
    try {
      await setTasks(prev => prev.map(t => t.id === id ? { ...t, status: next } : t));
    } catch { return; }
    const label: Record<TaskStatus, string> = {
      'In Progress': 'Task started',
      'For Review':  'Submitted for review',
      'Completed':   'Task completed',
      'Pending':     'Task reopened',
    };
    toast.success(label[next]);
    if (next === 'Completed' && task) {
      logActivity(projectId, { type: 'task', author: currentUser.name, initials: currentUser.initials, action: 'completed a task', detail: task.title });
    }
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
          onClick={() => { setAddingTask(p => !p); setNewTask(defaultNewTask); }}
          className={`flex-none flex items-center gap-1.5 text-xs font-medium border rounded-lg px-3 py-1.5 transition-colors ${
            addingTask ? 'bg-gray-100 text-gray-600 border-gray-200' : 'text-blue-600 border-blue-200 hover:bg-blue-50'
          }`}
        >
          {addingTask ? <><X className="w-3 h-3" /> Cancel</> : <><Plus className="w-3 h-3" /> Add Task</>}
        </button>
      </div>

      {/* Inline add-task form */}
      <AnimatePresence>
        {addingTask && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="bg-white border border-blue-200 rounded-xl px-4 py-3 space-y-3"
          >
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">New Task</p>
            <input
              autoFocus
              type="text"
              value={newTask.title}
              onChange={e => setNewTask(p => ({ ...p, title: e.target.value }))}
              onKeyDown={e => { if (e.key === 'Enter') handleAddTask(); if (e.key === 'Escape') setAddingTask(false); }}
              placeholder="Task title…"
              className="w-full text-sm px-3 py-2 border border-gray-200 rounded-lg bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder:text-gray-400"
            />
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                <label className="text-[11px] text-gray-400 font-medium">Priority</label>
                <div className="flex gap-1">
                  {PRIORITIES.map(p => (
                    <button
                      key={p}
                      onClick={() => setNewTask(prev => ({ ...prev, priority: p }))}
                      className={`text-[10px] font-semibold px-2 py-1 rounded-lg border transition-all ${
                        newTask.priority === p
                          ? p === 'High'   ? 'bg-red-50 text-red-600 border-red-200'
                          : p === 'Medium' ? 'bg-amber-50 text-amber-600 border-amber-200'
                          : 'bg-gray-100 text-gray-600 border-gray-200'
                          : 'bg-white text-gray-400 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <label className="text-[11px] text-gray-400 font-medium">Due</label>
                <input
                  type="date"
                  aria-label="Task due date"
                  value={newTask.due}
                  onChange={e => setNewTask(p => ({ ...p, due: e.target.value }))}
                  className="text-xs px-2 py-1 border border-gray-200 rounded-lg bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-700"
                />
              </div>
              <button
                onClick={handleAddTask}
                disabled={!newTask.title.trim()}
                className="ml-auto px-4 py-1.5 text-xs font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Add Task
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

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
              <TaskRow key={task.id} task={task} projectId={projectId} highlighted={String(task.id) === linkedId} onStatusChange={handleStatusChange} />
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
