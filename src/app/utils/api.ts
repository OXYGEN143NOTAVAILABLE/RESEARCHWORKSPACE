// All backend communication goes through this file.
// Backend: supabase/functions/server/index.tsx

import { supabase, SUPABASE_ANON_KEY, SUPABASE_URL } from '../lib/supabase';

const BASE = `${SUPABASE_URL}/functions/v1/server/make-server-a01f8da9`;

async function request<T>(route: string, options: RequestInit = {}): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('Sign in to continue.');
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${session.access_token}`);
  headers.set('apikey', SUPABASE_ANON_KEY);
  if (typeof options.body === 'string') headers.set('Content-Type', 'application/json');
  const res = await fetch(`${BASE}${route}`, { ...options, headers });
  const json = await res.json().catch(() => null);
  if (!res.ok || json === null) throw new Error(json?.error ?? 'Unable to reach the workspace. Try again.');
  return json as T;
}

export async function readKV<T>(key: string): Promise<T | null> {
  return (await request<{ value: T | null }>(`/kv/${encodeURIComponent(key)}`)).value;
}

export async function writeKV<T>(key: string, value: T): Promise<void> {
  await request(`/kv/${encodeURIComponent(key)}`, { method: 'PUT', body: JSON.stringify({ value }) });
}

// ── Files ─────────────────────────────────────────────────────────────────────

export async function uploadFile(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const { path } = await request<{ path: string }>('/files', { method: 'POST', body: form });
  if (!path) throw new Error('Storage did not return a file reference.');
  return path;
}

export async function getFileUrl(path: string): Promise<string> {
  const { url } = await request<{ url: string }>(`/file-url?${new URLSearchParams({ path })}`);
  return url;
}

export function safeWebUrl(value: string): string | null {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch { return null; }
}

// ── Activity ──────────────────────────────────────────────────────────────────

export type ActivityType = "upload" | "task" | "resource" | "comment" | "member" | "status";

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

export async function logActivity(projectId: number, entry: ActivityLogEntry): Promise<void> {
  await request(`/activity/${projectId}`, {
    method: "POST",
    body: JSON.stringify(entry),
  }).catch(() => {});
}

export async function getActivity(projectId: number): Promise<ActivityEntry[]> {
  try {
    const { entries } = await request<{ entries: ActivityEntry[] }>(`/activity/${projectId}`);
    return (entries ?? []) as ActivityEntry[];
  } catch { return []; }
}

// ── Auth ──────────────────────────────────────────────────────────────────────

export async function signOut(): Promise<void> {
  await supabase.auth.signOut().catch(() => {});
  try { localStorage.clear(); } catch {}
  // Desktop: replace with Electron session.clearStorageData() + reload
  window.location.href = "/login";
}
