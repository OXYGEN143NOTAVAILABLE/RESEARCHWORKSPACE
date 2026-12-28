import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { ResearchProject, ProjectMember } from '../data/projects';
import { useWorkspaceRecord } from './useWorkspaceRecord';
import { useAuth } from './AuthContext';
import { getSharedProjects } from '../utils/api';

const noProjects: ResearchProject[] = [];
const SharedProjects = createContext<{ projects: ResearchProject[]; loading: boolean; refresh: () => void }>({ projects: noProjects, loading: false, refresh: () => {} });
export const useSharedProjects = () => useContext(SharedProjects);

export type CreateProjectData = { title: string; description: string; field: string };

function makeProject(data: CreateProjectData, creator: ProjectMember): ResearchProject {
  const newProject: ResearchProject = {
    id: Date.now(),
    title: data.title,
    description: data.description || 'No description provided.',
    field: data.field,
    status: 'Planning',
    progress: 0,
    members: [creator],
    leader: creator,
    lastUpdated: 'Just now',
    createdDate: new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
    currentMilestone: 'Research Proposal',
    taskStats: { total: 0, completed: 0 },
  };
  return newProject;
}

export function useProjects() {
  const [owned, save, status, reload] = useWorkspaceRecord<ResearchProject[]>('projects:user-created', []);
  const shared = useSharedProjects();
  const projects = useMemo(() => [...owned, ...shared.projects.filter(p => !owned.some(o => o.id === p.id))], [owned, shared.projects]);
  return {
    projects, status: status === 'ready' && shared.loading ? 'loading' as const : status, reload,
    async addProject(data: CreateProjectData, creator: ProjectMember) {
      let project = makeProject(data, creator);
      await save(previous => {
        while (previous.some(item => item.id === project.id)) project = { ...project, id: project.id + 1 };
        return [project, ...previous];
      });
      return project;
    },
    saveImportedProject(project: ResearchProject) {
      return save(previous => {
        const existing = previous.find(item => item.id === project.id);
        if (!existing) return [project, ...previous];
        if (existing.imported?.token === project.imported?.token) return previous;
        throw new Error('A different project is using this identifier.');
      });
    },
    updateProject: (id: number, changes: Partial<ResearchProject>) =>
      save(previous => previous.map(p => p.id === id ? { ...p, ...changes } : p)),
    addProjectMember: (id: number, member: ProjectMember) => save(previous => {
      const project = previous.find(item => item.id === id);
      if (!project || project.members.some(existing => existing.name.toLowerCase() === member.name.toLowerCase())) {
        throw new Error('Team member could not be added.');
      }
      return previous.map(item => item.id === id ? { ...item, members: [...item.members, member] } : item);
    }),
    deleteProject: (id: number) => save(previous => previous.filter(p => p.id !== id)),
  };
}

export function ProjectsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [result, setResult] = useState<{ user: string; projects: ResearchProject[] }>();
  const [attempt, setAttempt] = useState(0);
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    void getSharedProjects(controller.signal).then(({ projects }) => {
      if (!controller.signal.aborted) setResult({ user: userId, projects });
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ user: userId, projects: noProjects });
    });
    return () => controller.abort();
  }, [userId, attempt]);
  return <SharedProjects.Provider value={{ projects: result?.user === userId ? result?.projects ?? noProjects : noProjects, loading: !!userId && result?.user !== userId, refresh: () => setAttempt(value => value + 1) }}>{children}</SharedProjects.Provider>;
}
