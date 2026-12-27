import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "jsr:@supabase/supabase-js@2.49.8";
import * as kv from "./kv_store.tsx";

const app = new Hono<{ Variables: { userId: string } }>();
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

function cleanPaperRecord(value: unknown, owner: string) {
  if (!Array.isArray(value)) return value;
  return value.map(section => ({
    ...section,
    versions: Array.isArray(section?.versions) ? section.versions.map(version => {
      if (!version || typeof version !== "object") return version;
      const { storagePath, ...rest } = version;
      if (rest.type !== "file") return rest;
      const [folder, name, ...extra] = typeof storagePath === "string" ? storagePath.split("/") : [];
      const previousId = folder === owner && extra.length === 0 ? name?.match(privateFilename)?.[1] : undefined;
      // Internal file versions never expose a direct storage URL, even for older records.
      return { ...rest, url: "", fileId: fileIdPattern.test(rest.fileId ?? "") ? rest.fileId : previousId };
    }) : [],
  }));
}

app.get("/make-server-a01f8da9/kv/:key", async (c) => {
  const owner = c.get("userId");
  const key = workspaceKey(owner, c.req.param("key"));
  if (!key) return c.json({ error: "Workspace record unavailable." }, 404);
  const value = await kv.get(key);
  c.header("Cache-Control", "no-store");
  return c.json({ value: key.startsWith(`${owner}:paper:`) ? cleanPaperRecord(value ?? null, owner) : value ?? null });
});

// KV set
app.put("/make-server-a01f8da9/kv/:key", async (c) => {
  const owner = c.get("userId");
  const key = workspaceKey(owner, c.req.param("key"));
  if (!key) return c.json({ error: "Workspace record unavailable." }, 404);
  const body = await c.req.json();
  if (!body || !Object.hasOwn(body, "value")) return c.json({ error: "Missing value." }, 400);
  await kv.set(key, key.startsWith(`${owner}:paper:`) ? cleanPaperRecord(body.value, owner) : body.value);
  return c.json({ ok: true });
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
  const owner = c.get("userId");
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
    const entry = await c.req.json();
    const key = `${c.get("userId")}:activity:${projectId}`;
    const existing: any[] = (await kv.get(key)) ?? [];
    const newEntry = {
      ...entry,
      id: Date.now(),
      time: "Just now",
      timestamp: new Date().toLocaleString("en-US", {
        month: "short", day: "numeric", year: "numeric",
        hour: "numeric", minute: "2-digit",
      }),
    };
    await kv.set(key, [newEntry, ...existing].slice(0, 200));
    return c.json({ ok: true });
  } catch (e: any) {
    return c.json({ error: e.message }, 500);
  }
});

// Get activity for a project
app.get("/make-server-a01f8da9/activity/:projectId", async (c) => {
  const projectId = c.req.param("projectId");
  try {
    const entries = (await kv.get(`${c.get("userId")}:activity:${projectId}`)) ?? [];
    return c.json({ entries });
  } catch (e: any) {
    return c.json({ error: e.message }, 500);
  }
});

Deno.serve(app.fetch);
