export type TaskStatus = 'Pending' | 'In Progress' | 'For Review' | 'Completed';

export interface Task {
  id: number;
  title: string;
  description?: string;
  assignee: string;
  initials: string;
  status: TaskStatus;
  due: string;
  priority: 'Low' | 'Medium' | 'High';
  paperSource?: { sectionId: string; sectionTitle: string; commentId?: string };
}

export const tasksByProject: Record<number, Task[]> = {};
