// All backend communication goes through this file.
// Backend: supabase/functions/server/index.tsx

const BASE = "https://btwakgxtgvaxcfuxefrf.supabase.co/functions/v1/server/make-server-a01f8da9";
const ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ0d2FrZ3h0Z3ZheGNmdXhlZnJmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkyNzA1NzUsImV4cCI6MjEwNDg0NjU3NX0.yFueZsBxfqh62Re6pZJrTRdvqr-Tds95vctycbr9Qig";

const authHeader = { Authorization: `Bearer ${ANON}` };
const jsonHeaders = { ...authHeader, "Content-Type": "application/json" };

// ── Files ─────────────────────────────────────────────────────────────────────

export async function uploadFile(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${BASE}/files`, { method: "POST", headers: authHeader, body: form });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? "Upload failed");
  }
  const { url } = await res.json();
  return url as string;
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
  fetch(`${BASE}/activity/${projectId}`, {
    method: "POST",
    headers: jsonHeaders,
    body: JSON.stringify(entry),
  }).catch(() => {});
}

export async function getActivity(projectId: number): Promise<ActivityEntry[]> {
  try {
    const res = await fetch(`${BASE}/activity/${projectId}`, { headers: authHeader });
    if (!res.ok) return [];
    const { entries } = await res.json();
    return (entries ?? []) as ActivityEntry[];
  } catch { return []; }
}

// ── Auth ──────────────────────────────────────────────────────────────────────

export async function signOut(): Promise<void> {
  const { supabase } = await import('../lib/supabase');
  await supabase.auth.signOut().catch(() => {});
  try { localStorage.clear(); } catch {}
  // Desktop: replace with Electron session.clearStorageData() + reload
  window.location.href = "/login";
}
