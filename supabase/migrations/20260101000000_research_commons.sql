begin;

create table public.commons_publications (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 180),
  author_name text not null check (char_length(btrim(author_name)) between 1 and 120),
  abstract text not null check (char_length(btrim(abstract)) between 1 and 1600),
  field text not null check (char_length(btrim(field)) between 1 and 80),
  kind text not null check (kind in ('thesis', 'article', 'poster', 'report', 'other')),
  source_url text not null check (
    char_length(source_url) <= 1800 and
    source_url ~* '^https://([a-z0-9-]+\.)+[a-z][a-z0-9-]*(/|[?#]|$)' and
    source_url !~ '[[:space:]\\?#]' and
    source_url !~* '^https://[^/?#]+\.(local|localhost|internal|test|invalid|example|onion)(/|[?#]|$)' and
    source_url !~* '^https://[^/?#]+\.(supabase\.co|figma\.site)(/|[?#]|$)'
  ),
  reuse_notice text not null check (reuse_notice in ('all-rights-reserved', 'cc-by', 'cc-by-nc', 'cc0')),
  work_year smallint check (work_year between 1000 and 9999),
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  search_text tsvector generated always as (to_tsvector('simple'::regconfig, title || ' ' || author_name || ' ' || abstract || ' ' || field)) stored
);

create index commons_publications_owner_idx on public.commons_publications(owner_id, created_at desc);
create index commons_publications_feed_idx on public.commons_publications(created_at desc, id) where is_published;
create index commons_publications_search_idx on public.commons_publications using gin(search_text) where is_published;

create table public.commons_bookmarks (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  publication_id uuid not null references public.commons_publications(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, publication_id)
);

-- Visibility history is not part of the member-facing API.
create table public.commons_visibility_events (
  publication_id uuid not null references public.commons_publications(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  is_published boolean not null,
  recorded_at timestamptz not null default clock_timestamp()
);

create index commons_visibility_events_publication_idx on public.commons_visibility_events(publication_id, recorded_at);

create function public.commons_log_visibility()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.is_published is distinct from old.is_published then
    insert into public.commons_visibility_events (publication_id, actor_id, is_published)
    values (new.id, auth.uid(), new.is_published);
  end if;
  return new;
end;
$$;
revoke all on function public.commons_log_visibility() from public, anon, authenticated;
create trigger commons_publication_visibility
  after insert or update of is_published on public.commons_publications
  for each row execute function public.commons_log_visibility();

alter table public.commons_publications enable row level security;
alter table public.commons_bookmarks enable row level security;
alter table public.commons_visibility_events enable row level security;

revoke all on public.commons_publications, public.commons_bookmarks, public.commons_visibility_events from public, anon, authenticated;
grant select (id, title, author_name, abstract, field, kind, source_url, reuse_notice, work_year, is_published, created_at, search_text)
  on public.commons_publications to authenticated;
grant insert (title, author_name, abstract, field, kind, source_url, reuse_notice, work_year),
  update (title, author_name, abstract, field, kind, source_url, reuse_notice, work_year, is_published)
  on public.commons_publications to authenticated;
grant select (publication_id, created_at), insert (publication_id), delete on public.commons_bookmarks to authenticated;

create policy "Signed-in members read published work or their own work"
  on public.commons_publications for select to authenticated
  using (is_published or owner_id = (select auth.uid()));
create policy "Members publish only as themselves"
  on public.commons_publications for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "Members manage only their own publications"
  on public.commons_publications for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy "Members read their own bookmarks"
  on public.commons_bookmarks for select to authenticated using (owner_id = (select auth.uid()));
create policy "Members remove their own bookmarks"
  on public.commons_bookmarks for delete to authenticated using (owner_id = (select auth.uid()));
create policy "Members bookmark published work for themselves"
  on public.commons_bookmarks for insert to authenticated
  with check (owner_id = (select auth.uid()) and exists (
    select from public.commons_publications p where p.id = publication_id and p.is_published
  ));

-- Narrow RPC: exposes only the caller's IDs, without granting access to owner_id.
create function public.commons_my_publication_ids()
returns setof uuid language sql stable security definer set search_path = ''
as $$
  select p.id from public.commons_publications p
  where p.owner_id = (select auth.uid())
$$;
revoke all on function public.commons_my_publication_ids() from public, anon, authenticated;
grant execute on function public.commons_my_publication_ids() to authenticated;

commit;
