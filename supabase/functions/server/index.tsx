import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "jsr:@supabase/supabase-js@2.49.8";
import * as kv from "./kv_store.tsx";

const app = new Hono();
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

// KV get
app.get("/make-server-a01f8da9/kv/:key", async (c) => {
  const key = decodeURIComponent(c.req.param("key"));
  const value = await kv.get(key);
  return c.json({ value: value ?? null });
});

// KV set
app.put("/make-server-a01f8da9/kv/:key", async (c) => {
  const key = decodeURIComponent(c.req.param("key"));
  const body = await c.req.json();
  await kv.set(key, body.value);
  return c.json({ ok: true });
});

// File upload → Supabase Storage
app.post("/make-server-a01f8da9/files", async (c) => {
  try {
    const formData = await c.req.formData();
    const file = formData.get("file") as File | null;
    if (!file) return c.json({ error: "No file" }, 400);

    const sb = storage();
    // Create bucket if missing (silently ignore error if it exists)
    await sb.storage.createBucket("uploads", { public: true }).catch(() => {});

    const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    const path = `${Date.now()}-${safeName}`;
    const bytes = await file.arrayBuffer();

    const { data, error } = await sb.storage
      .from("uploads")
      .upload(path, bytes, { contentType: file.type, upsert: false });

    if (error) return c.json({ error: error.message }, 500);

    const { data: { publicUrl } } = sb.storage.from("uploads").getPublicUrl(data.path);
    return c.json({ url: publicUrl, path: data.path, name: file.name, size: file.size });
  } catch (e: any) {
    return c.json({ error: e.message }, 500);
  }
});

// Log activity entry for a project
app.post("/make-server-a01f8da9/activity/:projectId", async (c) => {
  const projectId = c.req.param("projectId");
  try {
    const entry = await c.req.json();
    const key = `activity:${projectId}`;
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
    const entries = (await kv.get(`activity:${projectId}`)) ?? [];
    return c.json({ entries });
  } catch (e: any) {
    return c.json({ error: e.message }, 500);
  }
});

Deno.serve(app.fetch);
