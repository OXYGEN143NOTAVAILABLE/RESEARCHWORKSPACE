import React, { useState, useEffect } from 'react';
import { projects as initialProjects, ResearchProject, MY_STUDENT } from '../data/projects';
import { CreateProjectData } from '../components/CreateProjectModal';

// ── Supabase KV helpers (same endpoint as AppStore) ───────────────────────────
const _BASE = 'https://btwakgxtgvaxcfuxefrf.supabase.co/functions/v1/server/make-server-a01f8da9';
const _KEY  = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ0d2FrZ3h0Z3ZheGNmdXhlZnJmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkyNzA1NzUsImV4cCI6MjEwNDg0NjU3NX0.yFueZsBxfqh62Re6pZJrTRdvqr-Tds95vctycbr9Qig';
const _HDR  = { Authorization: `Bearer ${_KEY}`, 'Content-Type': 'application/json' };

async function kvGet(key: string): Promise<any> {
  try {
    const res = await fetch(`${_BASE}/kv/${encodeURIComponent(key)}`, { headers: _HDR });
    if (!res.ok) return undefined;
    const json = await res.json();
    return json?.value ?? undefined;
  } catch { return undefined; }
}

function kvSet(key: string, value: any): void {
  fetch(`${_BASE}/kv/${encodeURIComponent(key)}`, {
    method: 'PUT',
    headers: _HDR,
    body: JSON.stringify({ value }),
  }).catch(() => {});
}

// ── Module-level store ────────────────────────────────────────────────────────
let _projects: ResearchProject[] = [...initialProjects];
const _listeners = new Set<() => void>();
let _hydrated = false;

function notify() {
  _listeners.forEach(fn => fn());
}

function persistProjects() {
  // Only save user-created projects (id > max seed id) to avoid
  // overwriting seed data on first load with an empty remote state
  const userCreated = _projects.filter(p => p.id > 1_000_000);
  kvSet('projects:user-created', userCreated);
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
  persistProjects();
  return newProject;
}

export function useProjects() {
  const [projects, setProjects] = useState<ResearchProject[]>(_projects);

  useEffect(() => {
    const sync = () => setProjects([..._projects]);
    _listeners.add(sync);

    // Hydrate user-created projects from Supabase on first mount
    if (!_hydrated) {
      _hydrated = true;
      kvGet('projects:user-created').then((saved: ResearchProject[] | undefined) => {
        if (!saved || !Array.isArray(saved) || saved.length === 0) return;
        // Merge: keep seed projects + add any saved user-created ones not already present
        const existingIds = new Set(_projects.map(p => p.id));
        const toAdd = saved.filter(p => !existingIds.has(p.id));
        if (toAdd.length > 0) {
          _projects = [...toAdd, ..._projects];
          notify();
        }
      });
    }

    return () => { _listeners.delete(sync); };
  }, []);

  return { projects, addProject };
}

// No-op provider — kept so any legacy imports compile without change
export function ProjectsProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
