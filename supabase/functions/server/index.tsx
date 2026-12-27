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

// Generic KV get
app.get("/make-server-a01f8da9/kv/:key", async (c) => {
  const key = decodeURIComponent(c.req.param("key"));
  const value = await kv.get(key);
  return c.json({ value: value ?? null });
});

// Generic KV set
app.put("/make-server-a01f8da9/kv/:key", async (c) => {
  const key = decodeURIComponent(c.req.param("key"));
  const body = await c.req.json();
  await kv.set(key, body.value);
  return c.json({ ok: true });
});

Deno.serve(app.fetch);