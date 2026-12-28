create table public.workspace_invites (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  project_id bigint not null check (project_id > 0),
  email text not null check (char_length(email) between 3 and 254),
  expires_at timestamptz not null default (now() + interval '7 days'),
  member_id uuid references auth.users(id) on delete cascade,
  member_name text,
  unique (owner_id, project_id, email),
  unique (member_id, project_id)
);
create index workspace_invites_owner_project on public.workspace_invites(owner_id, project_id);
alter table public.workspace_invites enable row level security;
revoke all on public.workspace_invites from anon, authenticated;
grant select, insert, update, delete on public.workspace_invites to service_role;

create table public.workspace_ai_usage (
  account_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  requests integer not null,
  primary key (account_id, day)
);
alter table public.workspace_ai_usage enable row level security;
revoke all on public.workspace_ai_usage from anon, authenticated;
grant select, insert, update, delete on public.workspace_ai_usage to service_role;

create function public.workspace_take_ai_slot(account uuid)
returns boolean language sql set search_path = '' as $$
  with charged as (
    insert into public.workspace_ai_usage(account_id, day, requests) values (account, (now() at time zone 'utc')::date, 1)
    on conflict (account_id, day) do update set requests = workspace_ai_usage.requests + 1
      where workspace_ai_usage.requests < 30
    returning requests
  )
  select exists(select 1 from charged);
$$;
revoke all on function public.workspace_take_ai_slot(uuid) from public, anon, authenticated;
grant execute on function public.workspace_take_ai_slot(uuid) to service_role;

-- Conditional writes prevent silent overwrites of paper, task, and comment edits across accounts.
create function public.workspace_compare_write(record_key text, expected jsonb, replacement jsonb)
returns boolean language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(record_key, 0));
  if coalesce((select value from public.kv_store_a01f8da9 where key = record_key), 'null'::jsonb) is distinct from coalesce(expected, 'null'::jsonb) then
    return false;
  end if;
  insert into public.kv_store_a01f8da9(key, value)
    values (record_key, replacement)
    on conflict (key) do update set value = excluded.value;
  return true;
end;
$$;
revoke all on function public.workspace_compare_write(text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.workspace_compare_write(text, jsonb, jsonb) to service_role;
