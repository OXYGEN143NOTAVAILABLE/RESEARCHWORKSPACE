import type { PaperSection } from '../data/paper';
import type { ResearchProject } from '../data/projects';
import type { Task } from '../data/tasks';

const BASELINE_SECTION = 'imported-research';
const UNIFIED_MANUSCRIPT_SECTION = 'unified-manuscript';

export interface ProjectProgressSummary {
  progress: number | null;
  label: string;
  detail: string;
  filledSections: number;
  totalSections: number;
  completedTasks: number;
  totalTasks: number;
}

export function computeProjectProgress(input: {
  status: ResearchProject['status'];
  imported?: ResearchProject['imported'];
  sections: PaperSection[];
  tasks: Task[];
}): ProjectProgressSummary {
  const standardSections = input.sections.filter(
    section => section.id !== BASELINE_SECTION && section.id !== UNIFIED_MANUSCRIPT_SECTION,
  );
  const totalSections = standardSections.length;
  const filledSections = standardSections.filter(section => section.versions.length > 0).length;
  const totalTasks = input.tasks.length;
  const completedTasks = input.tasks.filter(task => task.status === 'Completed').length;

  if (input.status === 'Completed') {
    return {
      progress: 100,
      label: '100%',
      detail: 'Completed',
      filledSections,
      totalSections,
      completedTasks,
      totalTasks,
    };
  }

  const sectionRatio = totalSections > 0 ? filledSections / totalSections : 0;
  const taskRatio = totalTasks > 0 ? completedTasks / totalTasks : 0;

  if (input.imported) {
    const tracked = [
      filledSections > 0 && `${filledSections}/${totalSections} tracked sections`,
      totalTasks > 0 && `${completedTasks}/${totalTasks} tasks complete`,
    ].filter(Boolean);
    return {
      progress: null,
      label: 'Imported baseline',
      detail: tracked.join(' · '),
      filledSections,
      totalSections,
      completedTasks,
      totalTasks,
    };
  }

  if (totalSections > 0 && totalTasks > 0) {
    const progress = Math.round((sectionRatio * 0.5 + taskRatio * 0.5) * 100);
    return {
      progress,
      label: `${progress}%`,
      detail: `${filledSections}/${totalSections} sections · ${completedTasks}/${totalTasks} tasks`,
      filledSections,
      totalSections,
      completedTasks,
      totalTasks,
    };
  }
  if (totalSections > 0) {
    const progress = Math.round(sectionRatio * 100);
    return {
      progress,
      label: `${progress}%`,
      detail: `${filledSections}/${totalSections} sections`,
      filledSections,
      totalSections,
      completedTasks,
      totalTasks,
    };
  }
  if (totalTasks > 0) {
    const progress = Math.round(taskRatio * 100);
    return {
      progress,
      label: `${progress}%`,
      detail: `${completedTasks}/${totalTasks} tasks`,
      filledSections,
      totalSections,
      completedTasks,
      totalTasks,
    };
  }
  return {
    progress: 0,
    label: '0%',
    detail: 'No sections or tasks yet',
    filledSections,
    totalSections,
    completedTasks,
    totalTasks,
  };
}

type ProgressDisplayProject = { progress: number | null; imported?: unknown; status?: ResearchProject['status'] };

export function displayProjectProgress(project: ProgressDisplayProject): number | null {
  if (project.status === 'Completed') return 100;
  return project.imported ? null : project.progress;
}

export function formatProjectProgress(project: ProgressDisplayProject): string {
  const progress = displayProjectProgress(project);
  return progress == null ? (project.imported ? 'Imported baseline' : '0%') : `${progress}%`;
}
