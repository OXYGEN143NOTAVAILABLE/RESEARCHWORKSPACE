import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const engine = process.env.COMMONS_TEST_PGLITE;
test('collaboration tables and atomic saves are service-only; stale writes and excess AI requests are rejected', { skip: !engine }, async t => {
  const { PGlite } = await import(engine);
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
    create table public.kv_store_a01f8da9 (key text primary key, value jsonb not null);
    grant select, insert, update on public.kv_store_a01f8da9 to service_role;
    insert into auth.users values ('00000000-0000-4000-8000-000000000001');
  `);
  await db.exec(await readFile(new URL('../supabase/migrations/20260101000001_workspace_collaboration.sql', import.meta.url), 'utf8'));
  await db.exec(await readFile(new URL('../supabase/migrations/20260101000002_collaboration_polish.sql', import.meta.url), 'utf8'));
  for (const role of ['anon', 'authenticated']) {
    await db.exec(`reset role; set role ${role}`);
    await assert.rejects(db.query('select id from workspace_invites'), { code: '42501' });
    await assert.rejects(db.query('select workspace_compare_write($1, null, $2)', ['paper', '[]']), { code: '42501' });
    await assert.rejects(db.query('select workspace_take_ai_slot($1)', ['00000000-0000-4000-8000-000000000001']), { code: '42501' });
    await assert.rejects(db.query('select workspace_append_activity($1, $2::jsonb, 10)', ['act:1', '{"id":"a1"}']), { code: '42501' });
  }
  await db.exec('reset role; set role service_role');
  const compare = async (expected, replacement) => (await db.query(
    'select workspace_compare_write($1, $2::jsonb, $3::jsonb) as saved', ['paper', expected, replacement],
  )).rows[0].saved;
  assert.equal(await compare(null, '[{"draftText":"first"}]'), true);
  assert.equal(await compare(null, '[{"draftText":"stale"}]'), false);
  assert.equal(await compare('[{"draftText":"first"}]', '[{"draftText":"next"}]'), true);
  assert.equal(await compare('[{"draftText":"first"}]', '[]'), false);
  assert.deepEqual((await db.query("select value from kv_store_a01f8da9 where key = 'paper'")).rows, [{ value: [{ draftText: 'next' }] }]);
  const account = '00000000-0000-4000-8000-000000000001';
  for (let i = 0; i <= 30; i++) {
    assert.equal((await db.query('select workspace_take_ai_slot($1) as taken', [account])).rows[0].taken, i < 30);
  }
  assert.equal((await db.query('select workspace_append_activity($1, $2::jsonb, 2) as ok', ['act:1', '{"id":"a1"}'])).rows[0].ok, true);
  assert.equal((await db.query('select workspace_append_activity($1, $2::jsonb, 2) as ok', ['act:1', '{"id":"a2"}'])).rows[0].ok, true);
  assert.equal((await db.query('select workspace_append_activity($1, $2::jsonb, 2) as ok', ['act:1', '{"id":"a3"}'])).rows[0].ok, true);
  assert.deepEqual(
    (await db.query("select value from kv_store_a01f8da9 where key = 'act:1'")).rows,
    [{ value: [{ id: 'a3' }, { id: 'a2' }] }],
  );
});
