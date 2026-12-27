import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import * as kv from "./kv_store.tsx";
const app = new Hono();

// Enable logger
app.use('*', logger(console.log));

// Enable CORS for all routes and methods
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// Health check endpoint
app.get("/make-server-a01f8da9/health", (c) => {
  return c.json({ status: "ok" });
});

// Data store — GET /make-server-a01f8da9/data/:key
app.get("/make-server-a01f8da9/data/:key", async (c) => {
  const key = c.req.param("key");
  try {
    const value = await kv.get(key);
    return c.json({ key, value: value ?? null });
  } catch (e: any) {
    return c.json({ error: e.message }, 500);
  }
});

// Data store — PUT /make-server-a01f8da9/data/:key
app.put("/make-server-a01f8da9/data/:key", async (c) => {
  const key = c.req.param("key");
  try {
    const body = await c.req.json();
    await kv.set(key, body.value);
    return c.json({ ok: true });
  } catch (e: any) {
    return c.json({ error: e.message }, 500);
  }
});

// Data store — DELETE /make-server-a01f8da9/data/:key
app.delete("/make-server-a01f8da9/data/:key", async (c) => {
  const key = c.req.param("key");
  try {
    await kv.del(key);
    return c.json({ ok: true });
  } catch (e: any) {
    return c.json({ error: e.message }, 500);
  }
});

Deno.serve(app.fetch);
