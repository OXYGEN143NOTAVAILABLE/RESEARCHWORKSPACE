import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const engine = process.env.COMMONS_TEST_PGLITE;
const sql = await readFile(new URL('../supabase/qa/seed_workspace.sql', import.meta.url), 'utf8');

test('QA seed requires a confirmed account and preserves existing records on repeated runs', { skip: !engine }, async t => {
  const { PGlite } = await import(engine);
  const db = new PGlite();
  t.after(() => db.close());
  const qaId = '00000000-0000-4000-8000-000000000001';
  const otherId = '00000000-0000-4000-8000-000000000002';
  const email = 'research-qa+test@example.org';
  const qaSql = sql.replace('research-qa+replace-me@example.invalid', email);
  await db.exec(`
    create schema auth;
    create table auth.users (id uuid, email text, raw_user_meta_data jsonb, email_confirmed_at timestamptz);
    create table public.kv_store_a01f8da9 (key text primary key, value jsonb not null);
    insert into auth.users values ('${qaId}', '${email}', '{"full_name":"QA Tester"}', null);
    insert into public.kv_store_a01f8da9 values
      ('${qaId}:projects:user-created', '[{"id":42,"title":"Existing QA project"}]'),
      ('${otherId}:projects:user-created', '[{"id":43,"title":"Other account"}]');
  `);
  const count = async () => (await db.query('select count(*)::int as count from public.kv_store_a01f8da9')).rows[0].count;
  await assert.rejects(db.exec(sql), /Specify an existing/);
  await assert.rejects(db.exec(qaSql), /no rows/);
  assert.equal(await count(), 2);
  await db.exec('update auth.users set email_confirmed_at = now()');
  await db.exec(qaSql);
  assert.equal(await count(), 17);
  await db.query('update public.kv_store_a01f8da9 set value = $1 where key = $2', ['[{"title":"Edited fixture"}]', `${qaId}:tasks:910000001`]);
  await db.exec(qaSql);
  assert.equal(await count(), 17);
  const read = async key => (await db.query('select value from public.kv_store_a01f8da9 where key = $1', [key])).rows[0].value;
  assert.equal((await read(`${qaId}:projects:user-created`)).length, 4);
  assert.deepEqual(await read(`${qaId}:tasks:910000001`), [{ title: 'Edited fixture' }]);
  assert.deepEqual(await read(`${otherId}:projects:user-created`), [{ id: 43, title: 'Other account' }]);
});
