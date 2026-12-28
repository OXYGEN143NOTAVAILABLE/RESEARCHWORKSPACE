-- Fast collaborator lookup for shared projects, mentions, and per-project access checks.
create index if not exists workspace_invites_member_project
  on public.workspace_invites(member_id, project_id)
  where member_id is not null;

-- Atomic activity log prepend so concurrent co-author activity writes do not drop entries.
create or replace function public.workspace_append_activity(
  record_key text,
  entry jsonb,
  max_entries integer default 200
)
returns boolean language plpgsql set search_path = '' as $$
declare
  cap integer := greatest(1, least(coalesce(max_entries, 200), 500));
  current_entries jsonb;
  next_entries jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended(record_key, 0));
  select value into current_entries from public.kv_store_a01f8da9 where key = record_key;
  if current_entries is null or jsonb_typeof(current_entries) <> 'array' then
    current_entries := '[]'::jsonb;
  end if;
  select coalesce(jsonb_agg(item order by ord), '[]'::jsonb)
    into next_entries
    from (
      select item, ord
      from jsonb_array_elements(jsonb_build_array(entry) || current_entries) with ordinality as t(item, ord)
      limit cap
    ) bounded;
  insert into public.kv_store_a01f8da9(key, value)
    values (record_key, next_entries)
    on conflict (key) do update set value = excluded.value;
  return true;
end;
$$;
revoke all on function public.workspace_append_activity(text, jsonb, integer) from public, anon, authenticated;
grant execute on function public.workspace_append_activity(text, jsonb, integer) to service_role;
