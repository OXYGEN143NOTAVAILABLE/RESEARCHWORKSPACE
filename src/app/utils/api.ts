// All backend communication goes through this file.
// Backend: supabase/functions/server/index.tsx

import { supabase, SUPABASE_URL } from '../lib/supabase';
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

export async function writeKV<T>(key: string, value: T): Promise<void> {
  const split = key.indexOf(':');
  await request(`/kv/${encodeURIComponent(key.slice(split + 1))}`, { method: 'PUT', body: JSON.stringify({ value }) }, key.slice(0, split));
}

// ── Files ─────────────────────────────────────────────────────────────────────

export async function uploadFile(file: File, expectedOwner?: string): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const { id } = await request<{ id: string }>('/files', { method: 'POST', body: form }, expectedOwner);
  if (!id) throw new Error('Storage did not return a file reference.');
  return id;
}

export async function getFile(id: string, signal?: AbortSignal): Promise<Blob> {
  const response = await requestResponse(`/files/${encodeURIComponent(id)}`, { signal, cache: 'no-store' });
  return response.blob();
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
  try {
    const appearance = localStorage.getItem(APPEARANCE_KEY);
    localStorage.clear();
    if (appearance) localStorage.setItem(APPEARANCE_KEY, appearance);
  } catch {}
  // Desktop: replace with Electron session.clearStorageData() + reload
  window.location.href = "/login";
}
