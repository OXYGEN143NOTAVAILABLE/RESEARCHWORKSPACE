// All backend communication goes through this file.
// Backend: supabase/functions/server/index.tsx

import { supabase, SUPABASE_URL } from '../lib/supabase';
import { toast } from 'sonner';
import { APPEARANCE_KEY } from './appearance';

const BASE = `${SUPABASE_URL}/functions/v1/make-server-a01f8da9`;

async function requestResponse(route: string, options: RequestInit = {}, expectedOwner?: string): Promise<Response> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('Sign in to continue.');
  if (expectedOwner && session.user.id !== expectedOwner) throw new Error('The active account changed. Try again.');
  const headers = new Headers(options.headers);
  // Send the user JWT; the Edge Function does not require a separate apikey header.
  headers.set('Authorization', `Bearer ${session.access_token}`);
  if (typeof options.body === 'string') headers.set('Content-Type', 'application/json');
  const res = await fetch(`${BASE}${route}`, { ...options, headers });
  if (!res.ok) {
    const json = await res.json().catch(() => null);
    throw new Error(json?.error ?? 'Unable to reach the workspace. Try again.');
  }
  return res;
}

async function request<T>(route: string, options?: RequestInit, expectedOwner?: string): Promise<T> {
  const res = await requestResponse(route, options, expectedOwner);
  const json = await res.json().catch(() => null);
  if (json === null) throw new Error('The workspace returned an invalid response. Try again.');
  return json as T;
}

export async function readKV<T>(key: string): Promise<T | null> {
  const split = key.indexOf(':');
  return (await request<{ value: T | null }>(`/kv/${encodeURIComponent(key.slice(split + 1))}`, {}, key.slice(0, split))).value;
}

export async function writeKV<T>(key: string, value: T, expected?: T | null, importBaseline?: true): Promise<T> {
  const split = key.indexOf(':');
  const result = await request<{ value?: T }>(`/kv/${encodeURIComponent(key.slice(split + 1))}`, { method: 'PUT', body: JSON.stringify({ value, expected, importBaseline }) }, key.slice(0, split));
  return result.value ?? value;
}

export const getSharedProjects = (signal?: AbortSignal) =>
  request<{ projects: import('../data/projects').ResearchProject[] }>('/shared-projects', { signal, cache: 'no-store' });
export type Invite = { id: string; email: string; expiresAt: string; name?: string; accepted: boolean };
export const getProjectInvites = (id: number) => request<{ invites: Invite[] }>(`/team/${id}`, { cache: 'no-store' });
export const inviteTeammate = (id: number, email: string) =>
  request<{ id: string }>(`/team/${id}`, { method: 'POST', body: JSON.stringify({ email }) });
export const removeInvite = (id: number, invite: string) => request(`/team/${id}/${encodeURIComponent(invite)}`, { method: 'DELETE' });
export const acceptInvite = (token: string) =>
  request<{ projectId: number }>('/join-project', { method: 'POST', body: JSON.stringify({ token }) });
export const getAIProviders = (signal?: AbortSignal) => request<{ providers: { id: string; label: string }[] }>('/ai/providers', { signal, cache: 'no-store' });
export const askAI = (id: number, provider: string, question: string, excerpt: string, signal?: AbortSignal) =>
  request<{ answer: string }>(`/ai/${id}`, { signal, method: 'POST', body: JSON.stringify({ provider, question, excerpt }) });
export type DriveConfig = { clientId: string; developerKey: string; appId: string };
export const getDriveConfig = (signal?: AbortSignal) => request<{ config: DriveConfig | null; syncClientId?: string | null }>('/drive/config', { signal, cache: 'no-store' });
export type ProjectMention = { id: string; projectId: number; title: string; sectionId: string; threadId: string; author: string; text: string; timestamp: string };
export const getProjectMentions = (signal?: AbortSignal) => request<{ mentions: ProjectMention[] }>('/mentions', { signal, cache: 'no-store' });

// ── Files ─────────────────────────────────────────────────────────────────────

export async function uploadFile(file: File, expectedOwner?: string): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const { id } = await request<{ id: string }>('/files', { method: 'POST', body: form }, expectedOwner);
  if (!id) throw new Error('Storage did not return a file reference.');
  return id;
}

export async function getFile(id: string, signal?: AbortSignal, projectId?: number): Promise<Blob> {
  const response = await requestResponse(`/files/${encodeURIComponent(id)}${projectId ? `?project=${projectId}` : ''}`, { signal, cache: 'no-store' });
  return response.blob();
}

export async function downloadPrivateFile(fileId: string, filename: string) {
  const url = URL.createObjectURL(await getFile(fileId));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function safeWebUrl(value: string): string | null {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch { return null; }
}

// ── Activity ──────────────────────────────────────────────────────────────────

export type ActivityType = "upload" | "task" | "resource" | "comment" | "member" | "status" | "inbox";

export interface ActivityLogEntry {
  type: ActivityType;
  author: string;
  initials: string;
  action: string;
  detail?: string;
}

export interface ActivityEntry extends ActivityLogEntry {
  id: number;
  time: string;
  timestamp: string;
}

const activityChanges = new EventTarget();

export function subscribeToActivity(projectId: number, reload: () => void) {
  const key = String(projectId);
  activityChanges.addEventListener(key, reload);
  return () => activityChanges.removeEventListener(key, reload);
}

export async function logActivity(projectId: number, entry: ActivityLogEntry): Promise<void> {
  await request(`/activity/${projectId}`, {
    method: "POST",
    body: JSON.stringify(entry),
  });
  activityChanges.dispatchEvent(new Event(String(projectId)));
}

export function recordActivity(projectId: number, entry: ActivityLogEntry) {
  return logActivity(projectId, entry).catch(() => {
    toast.warning('Changes saved, but the activity entry could not be recorded.');
  });
}

export async function getActivity(projectId: number, signal?: AbortSignal): Promise<ActivityEntry[]> {
  const { entries } = await request<{ entries: ActivityEntry[] }>(`/activity/${projectId}`, { signal, cache: 'no-store' });
  if (!Array.isArray(entries)) throw new Error('The workspace returned invalid activity data.');
  return entries;
}

// ── Auth ──────────────────────────────────────────────────────────────────────

export async function signOut(): Promise<void> {
  await supabase.auth.signOut().catch(() => {});
  try {
    const appearance = localStorage.getItem(APPEARANCE_KEY);
    localStorage.clear();
    if (appearance) localStorage.setItem(APPEARANCE_KEY, appearance);
  } catch {}
  // Desktop: replace with Electron session.clearStorageData() + reload
  window.location.href = "/login";
}
