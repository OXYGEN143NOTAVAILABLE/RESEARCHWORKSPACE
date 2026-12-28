import type { Task } from '../data/tasks';

export function addPaperTask(tasks: Task[], task: Task): { tasks: Task[]; task: Task; created: boolean } {
  const source = task.paperSource;
  const existing = source?.commentId && tasks.find(item =>
    item.paperSource?.sectionId === source.sectionId && item.paperSource.commentId === source.commentId,
  );
  if (existing) return { tasks, task: existing, created: false };
  let id = task.id;
  while (tasks.some(item => item.id === id)) id++;
  const saved = id === task.id ? task : { ...task, id };
  return { tasks: [...tasks, saved], task: saved, created: true };
}
