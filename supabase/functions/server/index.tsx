import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "jsr:@supabase/supabase-js@2.49.8";
import * as kv from "./kv_store.tsx";

const app = new Hono<{ Variables: { userId: string } }>();
app.use('*', logger(console.log));
app.use("/*", cors({
  origin: "*",
  allowHeaders: ["Content-Type", "Authorization"],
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

// KV get
app.get("/make-server-a01f8da9/kv/:key", async (c) => {
  const key = c.req.param("key");
  if (!key.startsWith(`${c.get("userId")}:`)) return c.json({ error: "Access denied." }, 403);
  const value = await kv.get(key);
  return c.json({ value: value ?? null });
});

// KV set
app.put("/make-server-a01f8da9/kv/:key", async (c) => {
  const key = c.req.param("key");
  if (!key.startsWith(`${c.get("userId")}:`)) return c.json({ error: "Access denied." }, 403);
  const body = await c.req.json();
  await kv.set(key, body.value);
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
    const path = `${c.get("userId")}/${crypto.randomUUID()}.${extension}`;

    const { data, error } = await sb.storage
      .from(uploadsBucket)
      .upload(path, file, { contentType: paperMime[extension], upsert: false });

    if (error) return c.json({ error: error.message }, 500);

    return c.json({ path: data.path });
  } catch (e: any) {
    return c.json({ error: e.message }, 500);
  }
});

app.get("/make-server-a01f8da9/file-url", async (c) => {
  const path = c.req.query("path") ?? "";
  const [owner, name, ...rest] = path.split("/");
  if (owner !== c.get("userId") || rest.length || !/^[0-9a-f-]{36}\.(pdf|docx|pptx)$/.test(name ?? "")) {
    return c.json({ error: "Access denied." }, 403);
  }
  const { data, error } = await storage().storage.from(uploadsBucket).createSignedUrl(path, 1800);
  if (error) return c.json({ error: "File unavailable." }, 404);
  c.header("Cache-Control", "no-store");
  return c.json({ url: data.signedUrl });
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
