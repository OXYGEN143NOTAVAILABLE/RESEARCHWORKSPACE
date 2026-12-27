import React, { useState, useEffect } from 'react';
import { projects as initialProjects, ResearchProject, MY_STUDENT } from '../data/projects';
import { CreateProjectData } from '../components/CreateProjectModal';

// Module-level store — persists across route changes, no Provider required
let _projects: ResearchProject[] = [...initialProjects];
const _listeners = new Set<() => void>();

function notify() {
  _listeners.forEach(fn => fn());
}

export function addProject(data: CreateProjectData): ResearchProject {
  const newProject: ResearchProject = {
    id: Date.now(),
    title: data.title,
    description: data.description || 'No description provided.',
    field: data.field,
    status: 'Planning',
    progress: 0,
    members: [MY_STUDENT],
    leader: MY_STUDENT,
    lastUpdated: 'Just now',
    createdDate: new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
    currentMilestone: 'Research Proposal',
    taskStats: { total: 0, completed: 0 },
  };
  _projects = [newProject, ..._projects];
  notify();
  return newProject;
}

export function useProjects() {
  const [projects, setProjects] = useState<ResearchProject[]>(_projects);
  useEffect(() => {
    const sync = () => setProjects([..._projects]);
    _listeners.add(sync);
    return () => { _listeners.delete(sync); };
  }, []);
  return { projects, addProject };
}

// No-op provider — kept so RootLayout import compiles without change
export function ProjectsProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
