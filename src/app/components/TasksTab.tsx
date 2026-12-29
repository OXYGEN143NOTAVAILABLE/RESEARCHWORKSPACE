import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CheckCircle2, Circle, Clock, AlertCircle, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { Task, TaskStatus } from '../data/tasks';
import { useTasks } from '../context/AppStore';
import { useCurrentUser } from '../context/CurrentUser';
import { recordActivity as logActivity } from '../utils/api';
import { FilterSegmentedBar, WorkspaceEmptyState, InlineMetaRow } from './ui/WorkspacePrimitives';

const STATUS_FILTERS: Array<{ key: TaskStatus | ''; label: string }> = [
  { key: '',            label: 'All' },
  { key: 'Pending',     label: 'Pending' },
  { key: 'In Progress', label: 'In Progress' },
  { key: 'For Review',  label: 'For Review' },
  { key: 'Completed',   label: 'Completed' },
];

const statusConfig: Record<TaskStatus, {
  icon: React.ReactNode;
  textTone: string;
  next: TaskStatus;
  nextLabel: string;
}> = {
  'Pending':     { icon: <Circle className="h-4 w-4 text-muted-foreground" />,  textTone: 'text-muted-foreground', next: 'In Progress', nextLabel: 'Start task' },
  'In Progress': { icon: <Clock className="h-4 w-4 text-blue-600" />,           textTone: 'text-blue-600',         next: 'For Review',  nextLabel: 'Submit for review' },
  'For Review':  { icon: <AlertCircle className="h-4 w-4 text-amber-600" />,    textTone: 'text-amber-600',        next: 'Completed',   nextLabel: 'Approve and complete' },
  'Completed':   { icon: <CheckCircle2 className="h-4 w-4 text-green-600" />,   textTone: 'text-green-600',        next: 'Pending',     nextLabel: 'Reopen task' },
};

const priorityTone: Record<string, string> = {
  High:   'text-red-600 font-semibold',
  Medium: 'text-amber-600 font-medium',
  Low:    'text-muted-foreground',
};

const TaskRow = React.forwardRef<
  HTMLDivElement,
  { task: Task; projectId: number; highlighted: boolean; onStatusChange: (id: number, next: TaskStatus) => void }
>(({ task, projectId, highlighted, onStatusChange }, ref) => {
  const cfg = statusConfig[task.status];

  return (
    <motion.div
      ref={ref}
      id={`project-task-${task.id}`}
      tabIndex={highlighted ? -1 : undefined}
      layout
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.15 }}
      className={`flex items-start gap-2 border-b border-border px-3 py-3 transition-colors last:border-0 hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
        highlighted ? 'bg-accent/60' : ''
      }`}
    >
      <button
        type="button"
        onClick={() => onStatusChange(task.id, cfg.next)}
        aria-label={`${cfg.nextLabel}: ${task.title}`}
        title={cfg.nextLabel}
        className="grid size-10 flex-none place-items-center rounded-lg transition-colors hover:bg-muted"
      >
        {cfg.icon}
      </button>

      <div className="min-w-0 flex-1 py-1">
        <p className={`text-sm font-medium leading-snug ${task.status === 'Completed' ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
          {task.title}
        </p>
        {task.description && (
          <p className="mt-0.5 whitespace-pre-wrap wrap-anywhere text-sm text-muted-foreground">{task.description}</p>
        )}
        <InlineMetaRow
          className="mt-1.5"
          items={[
            <span className={`font-medium ${cfg.textTone}`}>{task.status}</span>,
            <span className={priorityTone[task.priority] ?? 'text-muted-foreground'}>{task.priority} priority</span>,
            task.due === 'No due date' ? task.due : `Due ${task.due}`,
            task.assignee,
          ]}
        />
        {task.paperSource && (
          <Link
            to={`/project/${projectId}/paper/${encodeURIComponent(task.paperSource.sectionId)}${task.paperSource.commentId ? `?comment=${encodeURIComponent(task.paperSource.commentId)}` : ''}`}
            className="mt-1.5 inline-flex min-h-9 items-center rounded-md text-xs font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
          >
            {task.paperSource.commentId ? 'View comment' : 'View paper section'}: {task.paperSource.sectionTitle}
          </Link>
        )}
      </div>

      <div className="flex flex-none items-center gap-2 py-1 pr-1">
        <div
          title={task.assignee}
          aria-hidden="true"
          className="flex h-7 w-7 flex-none items-center justify-center rounded-full border border-border bg-accent text-xs font-semibold text-accent-foreground"
        >
          {task.initials}
        </div>
      </div>
    </motion.div>
  );
});
TaskRow.displayName = 'TaskRow';

const PRIORITIES = ['Low', 'Medium', 'High'] as const;

const defaultNewTask: { title: string; priority: Task['priority']; due: string } = {
  title: '',
  priority: 'Medium',
  due: '',
};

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

  const filterOptions = STATUS_FILTERS
    .filter(({ key }) => key === '' || (counts[key] ?? 0) > 0 || filterStatus === key)
    .map(({ key, label }) => ({ value: key, label, count: counts[key] ?? 0 }));

  return (
    <div className="space-y-4">
      {/* Progress summary */}
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card px-4 py-3.5">
        <div className="min-w-[200px] flex-1">
          <div className="mb-1.5 flex justify-between text-xs text-muted-foreground tabular-nums">
            <span className="font-medium">{completedCount} of {tasks.length} tasks completed</span>
            <span className="font-semibold text-foreground">{pct}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <motion.div
              className="h-full rounded-full bg-primary"
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
            />
          </div>
        </div>
        <button
          type="button"
          onClick={() => { setAddingTask(p => !p); setNewTask(defaultNewTask); }}
          className={`flex min-h-10 flex-none items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
            addingTask
              ? 'border-border bg-muted text-foreground hover:bg-secondary'
              : 'border-primary bg-primary text-primary-foreground hover:opacity-90'
          }`}
        >
          {addingTask ? <><X className="h-3.5 w-3.5" /> Cancel</> : <><Plus className="h-3.5 w-3.5" /> Add Task</>}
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
            className="space-y-3 rounded-xl border border-primary/40 bg-card px-4 py-4"
          >
            <p className="text-xs font-semibold text-foreground">New task</p>
            <input
              autoFocus
              type="text"
              aria-label="Task title"
              value={newTask.title}
              onChange={e => setNewTask(p => ({ ...p, title: e.target.value }))}
              onKeyDown={e => { if (e.key === 'Enter') void handleAddTask(); if (e.key === 'Escape') setAddingTask(false); }}
              placeholder="What needs to get done?"
              className="min-h-11 w-full rounded-lg border border-input bg-input-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">Priority</span>
                <div className="flex gap-1">
                  {PRIORITIES.map(p => (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={newTask.priority === p}
                      onClick={() => setNewTask(prev => ({ ...prev, priority: p }))}
                      className={`min-h-9 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                        newTask.priority === p
                          ? 'border-primary bg-accent text-accent-foreground'
                          : 'border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <span>Due</span>
                <input
                  type="date"
                  aria-label="Task due date"
                  value={newTask.due}
                  onChange={e => setNewTask(p => ({ ...p, due: e.target.value }))}
                  className="min-h-9 rounded-lg border border-input bg-input-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </label>
              <button
                type="button"
                onClick={() => void handleAddTask()}
                disabled={!newTask.title.trim() || savingTask}
                className="ml-auto min-h-10 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:bg-muted disabled:text-muted-foreground"
              >
                {savingTask ? 'Adding…' : 'Add Task'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Status filter */}
      {tasks.length > 0 && (
        <FilterSegmentedBar
          label="Filter tasks by status"
          options={filterOptions}
          value={filterStatus}
          onChange={setFilterStatus}
        />
      )}

      {/* Task list */}
      {filtered.length > 0 ? (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <AnimatePresence mode="popLayout">
            {filtered.map(task => (
              <TaskRow
                key={task.id}
                task={task}
                projectId={projectId}
                highlighted={String(task.id) === linkedId}
                onStatusChange={handleStatusChange}
              />
            ))}
          </AnimatePresence>
        </div>
      ) : (
        <WorkspaceEmptyState
          icon={<CheckCircle2 className="h-5 w-5" />}
          title={filterStatus ? `No ${filterStatus.toLowerCase()} tasks` : 'No tasks yet'}
          description={
            filterStatus
              ? 'No tasks currently match this status filter.'
              : 'Add tasks to coordinate chapter drafts, literature checks, and reviews with your team.'
          }
          action={
            filterStatus ? (
              <button
                type="button"
                onClick={() => setFilterStatus('')}
                className="min-h-10 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
              >
                Show all tasks
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAddingTask(true)}
                className="min-h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                Add first task
              </button>
            )
          }
        />
      )}
    </div>
  );
}
