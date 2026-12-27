import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const engine = process.env.COMMONS_TEST_PGLITE;
const migration = await readFile(new URL('../supabase/migrations/20260101000000_research_commons.sql', import.meta.url), 'utf8');
const author = '00000000-0000-4000-8000-000000000001';
const reader = '00000000-0000-4000-8000-000000000002';

test('visibility, ownership, search, and bookmarks are enforced by PostgreSQL', { skip: engine ? false : 'Set COMMONS_TEST_PGLITE to the installed PGlite entry point' }, async t => {
  const { PGlite } = await import(engine);
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${author}'), ('${reader}');
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('test.user_id', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
  `);
  await db.exec(migration);

  async function signIn(role, user = '') {
    await db.exec(`reset role; set test.user_id = '${user}'; set role ${role}`);
  }
  async function rows(sql, params) { return (await db.query(sql, params)).rows; }
  const listingQuery = `insert into commons_publications (title, author_name, abstract, field, kind, source_url, reuse_notice)
    values ('Wetland restoration', 'A. Torres', 'A field survey', 'Ecology', 'report', $1, 'all-rights-reserved') returning id`;

  await signIn('authenticated', author);
  await assert.rejects(rows(listingQuery, ['https://doi.org/record?signature=abc']), { code: '23514' });
  await assert.rejects(rows(listingQuery, ['https://doi.org\\@private.edu/record']), { code: '23514' });
  await assert.rejects(rows(listingQuery, ['https://project.supabase.co/storage/v1/record']), { code: '23514' });
  const [{ id }] = await rows(listingQuery, ['https://doi.org/10.1234/record']);

  await signIn('anon');
  await assert.rejects(rows('select id from commons_publications'), { code: '42501' });
  await assert.rejects(rows('select commons_my_publication_ids()'), { code: '42501' });

  await signIn('authenticated', reader);
  assert.deepEqual(await rows("select id from commons_publications where is_published and kind = 'report' and search_text @@ websearch_to_tsquery('simple', 'wetland')"), [{ id }]);
  assert.deepEqual(await rows("select id from commons_publications where is_published and kind = 'thesis'"), []);
  assert.deepEqual(await rows('select commons_my_publication_ids()'), []);
  await assert.rejects(rows('select owner_id from commons_publications'), { code: '42501' });
  await assert.rejects(rows('select is_published from commons_visibility_events'), { code: '42501' });
  assert.deepEqual(await rows('update commons_publications set is_published = false where id = $1 returning id', [id]), []);
  await rows('insert into commons_bookmarks(publication_id) values ($1)', [id]);
  assert.deepEqual(await rows('select publication_id from commons_bookmarks'), [{ publication_id: id }]);

  await signIn('authenticated', author);
  assert.deepEqual(await rows('select publication_id from commons_bookmarks'), []);
  assert.deepEqual(await rows('select commons_my_publication_ids()'), [{ commons_my_publication_ids: id }]);
  assert.deepEqual(await rows('update commons_publications set is_published = false where id = $1 returning id', [id]), [{ id }]);
  assert.deepEqual(await rows('select id from commons_publications where id = $1', [id]), [{ id }]);

  await signIn('authenticated', reader);
  assert.deepEqual(await rows('select id from commons_publications where id = $1', [id]), []);
  assert.deepEqual(await rows('select b.publication_id, p.title from commons_bookmarks b left join commons_publications p on p.id = b.publication_id'), [{ publication_id: id, title: null }]);
  await rows('delete from commons_bookmarks where publication_id = $1', [id]);
  await assert.rejects(rows('insert into commons_bookmarks(publication_id) values ($1)', [id]), { code: '42501' });

  await signIn('authenticated', author);
  await rows('update commons_publications set is_published = true where id = $1 returning id', [id]);
  await db.exec('reset role');
  assert.deepEqual(await rows('select actor_id, is_published from commons_visibility_events order by recorded_at'), [true, false, true].map(is_published => ({ actor_id: author, is_published })));
});
