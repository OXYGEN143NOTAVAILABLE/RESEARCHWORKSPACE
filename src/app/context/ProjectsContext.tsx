import React, { createContext, useContext, useState } from 'react';
import { projects as initialProjects, ResearchProject, MY_STUDENT } from '../data/projects';
import { CreateProjectData } from '../components/CreateProjectModal';

interface ProjectsContextValue {
  projects: ResearchProject[];
  addProject: (data: CreateProjectData) => ResearchProject;
}

const ProjectsContext = createContext<ProjectsContextValue | null>(null);

export function ProjectsProvider({ children }: { children: React.ReactNode }) {
  const [projects, setProjects] = useState<ResearchProject[]>(initialProjects);

  const addProject = (data: CreateProjectData): ResearchProject => {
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
    setProjects(prev => [newProject, ...prev]);
    return newProject;
  };

  return (
    <ProjectsContext.Provider value={{ projects, addProject }}>
      {children}
    </ProjectsContext.Provider>
  );
}

export function useProjects() {
  const ctx = useContext(ProjectsContext);
  if (!ctx) throw new Error('useProjects must be used inside ProjectsProvider');
  return ctx;
}
