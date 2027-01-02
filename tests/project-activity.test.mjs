import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

// Exercise the real API logic with an isolated session and mocked HTTP transport.
const source = await readFile(new URL('../src/app/utils/api.ts', import.meta.url), 'utf8');
const sessionFixture = `
const SUPABASE_URL = 'https://qa.example.org';
const supabase = { auth: { getSession: async () => ({ data: { session: { access_token: 'test-token' } } }) } };
`;
const { outputText } = ts.transpileModule(sessionFixture + source.replace(/^import .+?;\r?\n/gm, ''), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { getActivity, logActivity, subscribeToActivity } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);

test('activity preserves a real empty feed but rejects errors and invalid responses', async t => {
  const replies = [
    Response.json({ entries: [] }),
    Response.json({ error: 'Storage unavailable' }, { status: 503 }),
    Response.json({}),
  ];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.match(url, /\/activity\/42$/);
    assert.equal(options.cache, 'no-store');
    return replies.shift();
  });
  assert.deepEqual(await getActivity(42), []);
  await assert.rejects(getActivity(42), /Storage unavailable/);
  await assert.rejects(getActivity(42), /invalid activity data/);
});

test('activity subscribers refresh only when an entry for their project saves', async t => {
  const replies = [Response.json({}, { status: 503 }), Response.json({ ok: true })];
  t.mock.method(globalThis, 'fetch', async () => replies.shift());
  let updates = 0;
  const stop = subscribeToActivity(42, () => updates++);
  const stopOther = subscribeToActivity(43, () => assert.fail('unrelated feed changed'));
  t.after(() => { stop(); stopOther(); });
  const entry = { type: 'inbox', author: 'QA', initials: 'QA', action: 'added a note to Inbox' };
  await assert.rejects(logActivity(42, entry));
  assert.equal(updates, 0);
  await logActivity(42, entry);
  assert.equal(updates, 1);
});
