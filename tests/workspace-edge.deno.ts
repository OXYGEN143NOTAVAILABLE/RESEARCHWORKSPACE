function equal(actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`Expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}`);
}

Deno.test("workspace Edge routes gate invitation acceptance, project records and private files", async () => {
  const host = "https://supabase.test";
  const owner = "00000000-0000-4000-8000-000000000001";
  const member = "00000000-0000-4000-8000-000000000002";
  const stranger = "00000000-0000-4000-8000-000000000003";
  const token = "00000000-0000-4000-8000-000000000004";
  const attached = "00000000-0000-4000-8000-000000000005";
  const unattached = "00000000-0000-4000-8000-000000000006";
  const projectId = 101;
  const paper = [{ id: "intro", versions: [{ type: "file", fileId: attached, url: "" }] }];
  const records = new Map<string, unknown>([
    [`${owner}:projects:user-created`, [{ id: projectId, title: "Private project" }]],
    [`${owner}:paper:${projectId}`, paper],
  ]);
  let invite: Record<string, unknown> | null = { id: token, email: "member@example.com", owner_id: owner, project_id: projectId, expires_at: "2199-01-01T00:00:00Z", member_id: null };
  let verified = false;
  let storageReads = 0;
  const original = { serve: Deno.serve, fetch: globalThis.fetch, url: Deno.env.get("SUPABASE_URL"), key: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") };
  Deno.env.set("SUPABASE_URL", host);
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "mock-test-key");
  let handler: ((request: Request) => Response | Promise<Response>) | undefined;
  Deno.serve = ((fn: typeof handler) => { handler = fn; }) as typeof Deno.serve;
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const eq = (field: string) => url.searchParams.get(field)?.slice(3);
    equal(url.origin, host);
    if (url.pathname === "/auth/v1/user") {
      const id = request.headers.get("Authorization")?.slice(7);
      if (![owner, member, stranger].includes(id ?? "")) return Response.json({ error: "No account" }, { status: 401 });
      return Response.json({ id, email: id === member ? "member@example.com" : `${id}@example.com`, email_confirmed_at: id === member && !verified ? null : "2026-01-01T00:00:00Z", user_metadata: { full_name: "Teammate" } });
    }
    if (url.pathname.endsWith("/kv_store_a01f8da9")) {
      const record = records.get(eq("key") ?? "");
      return Response.json(record === undefined ? [] : [{ value: record }]);
    }
    if (url.pathname.endsWith("/workspace_compare_write")) {
      const { record_key, expected, replacement } = await request.json();
      if (JSON.stringify(records.get(record_key) ?? null) !== JSON.stringify(expected)) return Response.json(false);
      records.set(record_key, replacement);
      return Response.json(true);
    }
    if (url.pathname.endsWith("/workspace_invites")) {
      const matching = invite && ["id", "email", "member_id", "project_id", "owner_id"].every(field =>
        !url.searchParams.has(field) || (url.searchParams.get(field) === "is.null" ? invite?.[field] === null : String(invite?.[field]) === eq(field)));
      if (request.method === "DELETE") { if (matching) invite = null; return new Response(null, { status: 204 }); }
      if (request.method === "PATCH") {
        if (!matching || Date.parse(String(invite?.expires_at)) <= Date.parse(eq("expires_at") ?? "")) return Response.json(null);
        Object.assign(invite!, await request.json());
        return Response.json(invite);
      }
      return Response.json(matching ? [invite] : []);
    }
    if (url.pathname.includes("/storage/v1/object/list/")) {
      storageReads++;
      const { prefix, search } = await request.json();
      return Response.json(prefix === owner && [attached, unattached].includes(search) ? [{ id: search, name: `${search}.pdf` }] : []);
    }
    if (url.pathname.endsWith(`/${owner}/${attached}.pdf`)) return new Response("%PDF-mock");
    throw new Error(`Unexpected mock request: ${request.method} ${url.pathname}`);
  };
  try {
    await import("../supabase/functions/server/index.tsx");
    if (!handler) throw new Error("Edge handler was not registered");
    const call = (user: string, route: string, method = "GET", body?: unknown) => handler!(new Request(`https://workspace.test/make-server-a01f8da9${route}`, {
      method, headers: { Authorization: `Bearer ${user}`, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
    }));
    const status = async (user: string, route: string, expected: number, method?: string, body?: unknown) => {
      const response = await call(user, route, method, body);
      equal(response.status, expected);
      return response;
    };
    await status(member, "/join-project", 400, "POST", { token });
    verified = true;
    await status(stranger, "/join-project", 404, "POST", { token });
    invite!.expires_at = "2000-01-01T00:00:00Z";
    await status(member, "/join-project", 400, "POST", { token });
    invite!.expires_at = "2199-01-01T00:00:00Z";
    await status(member, `/kv/paper:${projectId}`, 404);
    await status(member, "/join-project", 200, "POST", { token });
    await status(member, "/join-project", 200, "POST", { token });
    equal((await (await status(member, `/kv/paper:${projectId}`, 200)).json()).value, paper);
    await status(member, `/kv/resources:${projectId}`, 403);
    await status(member, `/kv/paper:${projectId}`, 403, "PUT", {
      expected: paper, value: [{ id: "intro", versions: [{ type: "file", fileId: unattached }] }],
    });
    await status(member, `/kv/paper:${projectId}`, 409, "PUT", { expected: null, value: paper, importBaseline: true });
    await status(member, `/kv/paper:${projectId}`, 409, "PUT", { value: paper });
    await status(stranger, `/files/${attached}?project=${projectId}`, 404);
    await status(member, `/files/${unattached}?project=${projectId}`, 404);
    equal(storageReads, 0);
    equal(await (await status(member, `/files/${attached}?project=${projectId}`, 200)).text(), "%PDF-mock");
    equal(await (await status(owner, `/files/${attached}`, 200)).text(), "%PDF-mock");
    await status(member, `/team/${projectId}/${token}`, 404, "DELETE");
    await status(owner, `/team/${projectId}/${token}`, 200, "DELETE");
    await status(member, `/kv/paper:${projectId}`, 404);
    await status(member, `/files/${attached}?project=${projectId}`, 404);
    await status(member, "/join-project", 404, "POST", { token });
    await status(stranger, "/kv/paper:202", 200, "PUT", { expected: null, value: paper, importBaseline: true });
    await status(stranger, "/kv/paper:202", 200, "PUT", { expected: null, value: paper, importBaseline: true });
    await status(stranger, "/kv/paper:202", 409, "PUT", { expected: null, value: [], importBaseline: true });
    await status(stranger, `/kv/${owner}:paper:${projectId}`, 404, "PUT", { expected: null, value: paper, importBaseline: true });
  } finally {
    Deno.serve = original.serve;
    globalThis.fetch = original.fetch;
    if (original.url === undefined) Deno.env.delete("SUPABASE_URL"); else Deno.env.set("SUPABASE_URL", original.url);
    if (original.key === undefined) Deno.env.delete("SUPABASE_SERVICE_ROLE_KEY"); else Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", original.key);
  }
});
