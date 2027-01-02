import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "jsr:@supabase/supabase-js@2.49.8";
import * as kv from "./kv_store.tsx";
import { askResearchAssistant, availableProviders } from "./assistant.ts";
import { mergeProjectComments } from "./paper-comments.ts";
import { initialsFromName, matchesMention } from "./collaboration-helpers.ts";

const app = new Hono<{ Variables: { userId: string; email: string; name: string } }>();
app.use('*', logger(console.log));
app.use("/*", cors({
  origin: "*",
  allowHeaders: ["Content-Type", "Authorization", "apikey"],
  allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  exposeHeaders: ["Content-Length"],
  maxAge: 600,
}));

function storage() {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
}

// Health
app.get("/make-server-a01f8da9/health", (c) => c.json({ status: "ok" }));

app.use("/make-server-a01f8da9/*", async (c, next) => {
  const token = c.req.header("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return c.json({ error: "Sign in to continue." }, 401);
  const { data: { user }, error } = await storage().auth.getUser(token);
  if (error || !user) return c.json({ error: "Sign in to continue." }, 401);
  c.set("userId", user.id);
  c.set("email", user.email_confirmed_at ? (user.email ?? "").toLowerCase() : "");
  c.set("name", String(user.user_metadata?.full_name || user.user_metadata?.name || "Teammate").trim().slice(0, 80) || "Teammate");
  await next();
});

function workspaceKey(owner: string, key: string) {
  // Accept old clients' account-prefixed keys only for the authenticated owner.
  if (key.startsWith(`${owner}:`)) key = key.slice(owner.length + 1);
  if (!/^(projects:user-created|library:(items|categories)|(tasks|resources|inbox|paper|comments):[0-9]+)$/.test(key)) return null;
  return `${owner}:${key}`;
}

const fileIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const privateFilename = /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.(pdf|docx|pptx)$/i;
const projectNumber = (value: string) => /^[1-9]\d{0,15}$/.test(value) && Number.isSafeInteger(Number(value));

async function ownedProject(owner: string, projectId: string) {
  if (!projectNumber(projectId)) return null;
  const projects = await kv.get(`${owner}:projects:user-created`);
  return Array.isArray(projects) ? projects.find(project => project?.id === Number(projectId)) ?? null : null;
}

async function projectAccess(user: string, projectId: string) {
  const project = await ownedProject(user, projectId);
  if (project) return { owner: user, project };
  if (!projectNumber(projectId)) return null;
  const { data, error } = await storage().from("workspace_invites").select("owner_id").eq("project_id", projectId).eq("member_id", user).maybeSingle();
  if (error || !data) return null;
  const shared = await ownedProject(data.owner_id, projectId);
  return shared ? { owner: data.owner_id as string, project: shared } : null;
}

function referencedFiles(value: unknown) {
  const refs = new Set<string>();
  if (Array.isArray(value)) for (const section of value) {
    if (!Array.isArray(section?.versions)) continue;
    for (const version of section.versions) {
      if (version?.type === "file" && typeof version.fileId === "string" && fileIdPattern.test(version.fileId)) refs.add(version.fileId);
    }
  }
  return refs;
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, part]) => `${JSON.stringify(key)}:${canonical(part)}`).join(",")}}`;
  return JSON.stringify(value ?? null);
}

app.get("/make-server-a01f8da9/ai/providers", c => {
  c.header("Cache-Control", "no-store");
  return c.json({ providers: availableProviders() });
});

app.get("/make-server-a01f8da9/drive/config", c => {
  c.header("Cache-Control", "no-store");
  const clientId = Deno.env.get("RESEARCH_GOOGLE_CLIENT_ID");
  const developerKey = Deno.env.get("RESEARCH_GOOGLE_PICKER_KEY");
  const appId = Deno.env.get("RESEARCH_GOOGLE_PROJECT_NUMBER");
  return c.json({
    config: clientId && developerKey && appId ? { clientId, developerKey, appId } : null,
    syncClientId: clientId || null,
  });
});

app.post("/make-server-a01f8da9/ai/:projectId", async c => {
  if (!await projectAccess(c.get("userId"), c.req.param("projectId"))) return c.json({ error: "Project unavailable." }, 404);
  const body = await c.req.json<{ provider?: unknown; question?: unknown; excerpt?: unknown }>().catch((): null => null);
  if (!body) return c.json({ error: "Invalid request." }, 400);
  const result = await askResearchAssistant(body.provider, body.question, body.excerpt, async () => {
    const { data, error } = await storage().rpc("workspace_take_ai_slot", { account: c.get("userId") });
    if (error) throw new Error("AI usage tracking unavailable.");
    return data === true;
  }).catch(() => ({ status: 503, error: "The AI service is not ready. Check the workspace setup." }));
  return c.json(result, result.status as 200 | 400 | 429 | 502 | 503);
});

app.get("/make-server-a01f8da9/shared-projects", async c => {
  const { data, error } = await storage().from("workspace_invites").select("owner_id,project_id").eq("member_id", c.get("userId")).limit(100);
  if (error) return c.json({ error: "Shared projects are unavailable." }, 503);
  const projects = await Promise.all(data.map(async row => {
    const project = await ownedProject(row.owner_id, String(row.project_id));
    if (!project) return null;
    const roster = await storage().from("workspace_invites").select("member_name").eq("owner_id", row.owner_id).eq("project_id", row.project_id).not("member_id", "is", null);
    const members = [...(Array.isArray(project.members) ? project.members : [])];
    for (const person of roster.data ?? []) {
      const name = person.member_name;
      if (typeof name === "string" && name && !members.some(member => member.name === name)) members.push({ name, initials: initialsFromName(name) });
    }
    return { ...project, members, shared: true };
  }));
  c.header("Cache-Control", "no-store");
  return c.json({ projects: projects.filter(Boolean) });
});

app.get("/make-server-a01f8da9/mentions", async c => {
  const user = c.get("userId");
  const { data: memberships, error } = await storage().from("workspace_invites")
    .select("owner_id,project_id,member_name").eq("member_id", user).limit(40);
  if (error) return c.json({ error: "Mentions are unavailable. Check the collaboration setup." }, 503);
  const mine = await kv.get(`${user}:projects:user-created`);
  const candidates = [
    ...(Array.isArray(mine) ? mine.slice(0, 40).map(project => ({ owner: user, id: String(project.id), name: project.leader?.name || c.get("name") })) : []),
    ...memberships.map(row => ({ owner: row.owner_id, id: String(row.project_id), name: row.member_name || c.get("name") })),
  ];
  const results = await Promise.all(candidates.map(async candidate => {
    const project = await ownedProject(candidate.owner, candidate.id);
    const mentionNames = [candidate.name, c.get("name")];
    if (!project || !mentionNames.some(name => typeof name === "string" && name.trim())) return [];
    const record = await kv.get(`${candidate.owner}:comments:${candidate.id}`);
    if (!record || typeof record !== "object") return [];
    return Object.entries(record).flatMap(([sectionId, threads]) => !Array.isArray(threads) ? [] : threads.flatMap(thread => {
      if (typeof thread?.id !== "string") return [];
      const posts = [thread, ...(Array.isArray(thread.replies) ? thread.replies : [])];
      return posts.flatMap(post =>
        typeof post?.text === "string" && typeof post.id === "string" && post.authorAccountId && post.authorAccountId !== user && matchesMention(post.text, mentionNames)
          ? [{ id: post.id, projectId: Number(candidate.id), title: project.title, sectionId, threadId: thread.id, author: post.author, text: post.text.slice(0, 250), timestamp: post.createdAt || "" }]
          : [],
      );
    }));
  }));
  c.header("Cache-Control", "no-store");
  return c.json({ mentions: results.flat().sort((a, b) => (Date.parse(b.timestamp) || 0) - (Date.parse(a.timestamp) || 0)).slice(0, 50) });
});

app.get("/make-server-a01f8da9/team/:projectId", async c => {
  const owner = c.get("userId");
  const projectId = c.req.param("projectId");
  if (!await ownedProject(owner, projectId)) return c.json({ error: "Only the project owner can manage invitations." }, 403);
  const { data, error } = await storage().from("workspace_invites").select("id,email,expires_at,member_name,member_id")
    .eq("owner_id", owner).eq("project_id", projectId).order("expires_at", { ascending: false }).limit(100);
  if (error) return c.json({ error: "Project invitations are unavailable. Check the database setup." }, 503);
  c.header("Cache-Control", "no-store");
  return c.json({ invites: data.map(row => ({ id: row.id, email: row.email, expiresAt: row.expires_at, name: row.member_name, accepted: !!row.member_id })) });
});

app.post("/make-server-a01f8da9/team/:projectId", async c => {
  const owner = c.get("userId");
  const projectId = c.req.param("projectId");
  if (!await ownedProject(owner, projectId)) return c.json({ error: "Only the project owner can invite teammates." }, 403);
  const body = await c.req.json<{ email?: unknown }>().catch((): null => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || email === c.get("email")) return c.json({ error: "Enter a teammate’s email address." }, 400);
  const sb = storage();
  const { count, error: countError } = await sb.from("workspace_invites").select("id", { count: "exact", head: true }).eq("owner_id", owner).eq("project_id", projectId);
  if (countError) return c.json({ error: "Project invitations are unavailable. Check the database setup." }, 503);
  if ((count ?? 0) >= 100) return c.json({ error: "Remove an old invitation before adding another." }, 429);
  const { data, error } = await sb.from("workspace_invites").insert({ owner_id: owner, project_id: projectId, email }).select("id").single();
  if (error) return c.json({ error: error.code === "23505" ? "An invitation already exists for that address." : "Couldn’t create the invitation." }, 400);
  return c.json({ id: data.id }, 201);
});

app.delete("/make-server-a01f8da9/team/:projectId/:invite", async c => {
  const owner = c.get("userId");
  const projectId = c.req.param("projectId");
  const invite = c.req.param("invite");
  if (!fileIdPattern.test(invite) || !await ownedProject(owner, projectId)) return c.json({ error: "Invitation unavailable." }, 404);
  const { error } = await storage().from("workspace_invites").delete().eq("id", invite).eq("owner_id", owner).eq("project_id", projectId);
  return error ? c.json({ error: "Couldn’t remove access." }, 503) : c.json({ ok: true });
});

app.post("/make-server-a01f8da9/join-project", async c => {
  const body = await c.req.json<{ token?: unknown }>().catch((): null => null);
  if (typeof body?.token !== "string" || !fileIdPattern.test(body.token) || !c.get("email")) return c.json({ error: "Open a valid invitation and sign in with the verified email it was sent to." }, 400);
  const sb = storage();
  const { data: invite, error } = await sb.from("workspace_invites").select("id,owner_id,project_id,member_id,expires_at")
    .eq("id", body.token).eq("email", c.get("email")).maybeSingle();
  const user = c.get("userId");
  if (error || !invite || invite.owner_id === user || !await ownedProject(invite.owner_id, String(invite.project_id))
    || await ownedProject(user, String(invite.project_id))) return c.json({ error: "This invitation is unavailable for your account." }, 404);
  if (invite.member_id === user) return c.json({ projectId: invite.project_id });
  if (invite.member_id || Date.parse(invite.expires_at) <= Date.now()) return c.json({ error: "This invitation has expired or was already used." }, 400);
  const { data, error: updateError } = await sb.from("workspace_invites").update({ member_id: user, member_name: c.get("name") })
    .eq("id", invite.id).eq("email", c.get("email")).is("member_id", null).gt("expires_at", new Date().toISOString()).select("project_id").maybeSingle();
  if (updateError || !data) return c.json({ error: "The invitation could not be accepted." }, 409);
  return c.json({ projectId: data.project_id });
});

function cleanPaperRecord(value: unknown, owner: string) {
  if (!Array.isArray(value)) return value;
  return value.map(section => ({
    ...section,
    versions: Array.isArray(section?.versions) ? (section.versions as unknown[]).map(version => {
      if (!version || typeof version !== "object") return version;
      const { storagePath, ...rest } = version as Record<string, unknown>;
      if (rest.type !== "file") return rest;
      const [folder, name, ...extra] = typeof storagePath === "string" ? storagePath.split("/") : [];
      const previousId = folder === owner && extra.length === 0 ? name?.match(privateFilename)?.[1] : undefined;
      // Internal file versions never expose a direct storage URL, even for older records.
      return { ...rest, url: "", fileId: typeof rest.fileId === "string" && fileIdPattern.test(rest.fileId) ? rest.fileId : previousId ?? null };
    }) : [],
  }));
}

app.get("/make-server-a01f8da9/kv/:key", async (c) => {
  const user = c.get("userId");
  const requested = workspaceKey(user, c.req.param("key"));
  const suffix = requested?.slice(user.length + 1);
  const scoped = suffix?.match(/^(paper|comments|tasks|resources|inbox):(\d+)$/);
  const access = scoped ? await projectAccess(user, scoped[2]) : null;
  if (scoped && !access) return c.json({ error: "Workspace record unavailable." }, 404);
  if (scoped && access?.owner !== user && !/^(paper|comments|tasks)$/.test(scoped[1])) return c.json({ error: "Workspace record unavailable." }, 403);
  const owner = access?.owner ?? user;
  const key = suffix ? workspaceKey(owner, suffix) : null;
  if (!key) return c.json({ error: "Workspace record unavailable." }, 404);
  const value = await kv.get(key);
  c.header("Cache-Control", "no-store");
  return c.json({ value: key.startsWith(`${owner}:paper:`) ? cleanPaperRecord(value ?? null, owner) : value ?? null });
});

// KV set
app.put("/make-server-a01f8da9/kv/:key", async (c) => {
  const user = c.get("userId");
  const requested = workspaceKey(user, c.req.param("key"));
  const suffix = requested?.slice(user.length + 1);
  const scoped = suffix?.match(/^(paper|comments|tasks|resources|inbox):(\d+)$/);
  const access = scoped ? await projectAccess(user, scoped[2]) : null;
  // Import saves the private baseline before adding the project to the owner’s list.
  const owner = access?.owner ?? user;
  if (scoped && access && owner !== user && !/^(paper|comments|tasks)$/.test(scoped[1])) return c.json({ error: "Workspace record unavailable." }, 403);
  const key = suffix ? workspaceKey(owner, suffix) : null;
  if (!key) return c.json({ error: "Workspace record unavailable." }, 404);
  const body = await c.req.json<{ value?: unknown; expected?: unknown; importBaseline?: boolean }>().catch((): null => null);
  if (!body || !Object.hasOwn(body, "value")) return c.json({ error: "Missing value." }, 400);
  const isPaper = scoped?.[1] === "paper";
  const collaborative = scoped?.[1] === "tasks" || scoped?.[1] === "comments" || isPaper;
  const importing = body.importBaseline === true;
  if (importing && (!isPaper || access || !scoped || !projectNumber(scoped[2]) || body.expected !== null || !Array.isArray(body.value))) {
    return c.json({ error: "This import cannot replace a project or paper." }, 409);
  }
  if (scoped && !access && !importing) return c.json({ error: "Workspace record unavailable." }, 404);
  if (collaborative && !Object.hasOwn(body, "expected")) return c.json({ error: "Refresh the workspace before editing this record." }, 409);
  let value = isPaper ? cleanPaperRecord(body.value, owner) : body.value;
  if (scoped && collaborative) {
    const raw = await kv.get(key) ?? null;
    const normalized = isPaper ? cleanPaperRecord(raw, owner) : raw;
    if (importing && raw !== null && canonical(value) === canonical(normalized)) return c.json({ ok: true, value: normalized });
    if (owner !== user && isPaper) {
      const existing = referencedFiles(normalized);
      const requestedFiles = referencedFiles(value);
      if (existing.size !== requestedFiles.size || [...requestedFiles].some(id => !existing.has(id))) return c.json({ error: "Only the project owner may change private file attachments." }, 403);
    }
    if (canonical(body.expected) !== canonical(normalized)) return c.json({ error: "Another edit was saved. Reload the record and try again." }, 409);
    if (scoped[1] === "comments") {
      try { value = mergeProjectComments(raw, value, { id: user, name: c.get("name") }); }
      catch { return c.json({ error: "Invalid paper comment." }, 400); }
    }
    const { data, error } = await storage().rpc("workspace_compare_write", { record_key: key, expected: raw, replacement: value });
    if (error) return c.json({ error: "Collaborative saving is unavailable. Check the database setup." }, 503);
    if (!data) return c.json({ error: "Another edit was saved. Try again to load the latest version." }, 409);
  } else {
    await kv.set(key, value);
  }
  return c.json({ ok: true, value });
});

const uploadsBucket = "research-private-uploads";
const paperMime: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

app.post("/make-server-a01f8da9/files", async (c) => {
  try {
    const formData = await c.req.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || !file.size) return c.json({ error: "Choose a non-empty file." }, 400);
    if (file.size > 20 * 1024 * 1024) return c.json({ error: "Files must be 20 MB or smaller." }, 413);
    const extension = file.name.toLowerCase().split(".").pop() ?? "";
    if (!Object.hasOwn(paperMime, extension)) return c.json({ error: "Choose a PDF, DOCX, or PPTX file." }, 400);
    if (extension === "pdf" && await file.slice(0, 5).text() !== "%PDF-") {
      return c.json({ error: "This file is not a valid PDF." }, 400);
    }

    const sb = storage();
    let { data: bucket } = await sb.storage.getBucket(uploadsBucket);
    if (!bucket) {
      await sb.storage.createBucket(uploadsBucket, { public: false, fileSizeLimit: 20 * 1024 * 1024 });
      ({ data: bucket } = await sb.storage.getBucket(uploadsBucket));
    }
    if (!bucket || bucket.public) return c.json({ error: "Private storage is not available." }, 503);
    const id = crypto.randomUUID();
    const path = `${c.get("userId")}/${id}.${extension}`;

    const { error } = await sb.storage
      .from(uploadsBucket)
      .upload(path, file, { contentType: paperMime[extension], upsert: false });

    if (error) return c.json({ error: "The file could not be saved. Try again." }, 500);

    return c.json({ id }, 201);
  } catch {
    return c.json({ error: "The upload could not be completed." }, 500);
  }
});

app.get("/make-server-a01f8da9/files/:id", async (c) => {
  const fileId = c.req.param("id");
  if (!fileIdPattern.test(fileId)) return c.json({ error: "File unavailable." }, 404);
  const user = c.get("userId");
  const projectId = c.req.query("project");
  let owner = user;
  if (projectId) {
    const access = await projectAccess(user, projectId);
    if (!access) return c.json({ error: "File unavailable." }, 404);
    owner = access.owner;
    if (owner !== user && !referencedFiles(cleanPaperRecord(await kv.get(`${owner}:paper:${projectId}`), owner)).has(fileId)) return c.json({ error: "File unavailable." }, 404);
  }
  const bucket = storage().storage.from(uploadsBucket);
  const { data: entries, error: listError } = await bucket.list(owner, { search: fileId, limit: 4 });
  const name = entries?.find(entry => entry.id && entry.name.match(privateFilename)?.[1] === fileId)?.name;
  if (listError || !name) return c.json({ error: "File unavailable." }, 404);

  const { data: file, error } = await bucket.download(`${owner}/${name}`);
  if (error || !file) return c.json({ error: "File unavailable." }, 404);
  const extension = name.split(".").pop()!;
  return new Response(file.stream(), {
    headers: {
      "Content-Type": paperMime[extension],
      "Content-Disposition": `attachment; filename="research-document.${extension}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});

// Log activity entry for a project
app.post("/make-server-a01f8da9/activity/:projectId", async (c) => {
  const projectId = c.req.param("projectId");
  try {
    const entry = await c.req.json<Record<string, unknown>>();
    const access = await projectAccess(c.get("userId"), projectId);
    if (!access) return c.json({ error: "Project unavailable." }, 404);
    const key = `${access.owner}:activity:${projectId}`;
    const newEntry = {
      ...entry,
      ...(access.owner !== c.get("userId") ? { author: c.get("name"), initials: initialsFromName(c.get("name")) } : {}),
      id: Date.now(),
      time: "Just now",
      timestamp: new Date().toLocaleString("en-US", {
        month: "short", day: "numeric", year: "numeric",
        hour: "numeric", minute: "2-digit",
      }),
    };
    const { error } = await storage().rpc("workspace_append_activity", { record_key: key, entry: newEntry, max_entries: 200 });
    if (error) {
      if (error.code === "PGRST202" || error.code === "42883") {
        const existing: unknown[] = (await kv.get(key)) ?? [];
        await kv.set(key, [newEntry, ...existing].slice(0, 200));
      } else {
        return c.json({ error: "Activity could not be recorded." }, 503);
      }
    }
    return c.json({ ok: true });
  } catch (e: any) {
    return c.json({ error: e.message }, 500);
  }
});

// Get activity for a project
app.get("/make-server-a01f8da9/activity/:projectId", async (c) => {
  const projectId = c.req.param("projectId");
  try {
    const access = await projectAccess(c.get("userId"), projectId);
    if (!access) return c.json({ error: "Project unavailable." }, 404);
    const entries = (await kv.get(`${access.owner}:activity:${projectId}`)) ?? [];
    c.header("Cache-Control", "no-store");
    return c.json({ entries });
  } catch (e: any) {
    return c.json({ error: e.message }, 500);
  }
});

Deno.serve(app.fetch);
