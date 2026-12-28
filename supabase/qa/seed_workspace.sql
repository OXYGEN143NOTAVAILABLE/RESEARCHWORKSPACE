-- Run manually in a non-production Supabase SQL Editor. Not a migration.
-- Replace the email below with that of an existing, confirmed, dedicated QA account.
do $seed$
declare
  qa_email constant text := 'research-qa+replace-me@example.invalid';
  owner_id uuid;
  person jsonb;
  workspace_key text;
  project_list jsonb;
  paper jsonb;
  sample record;
  stamp text := to_char(now(), 'Mon DD, YYYY');
  due_date text := to_char(now() + interval '7 days', 'Mon DD, YYYY');
begin
  if qa_email not like 'research-qa+%@%' or qa_email like '%@example.invalid' then
    raise exception 'Specify an existing non-production research-qa+ account';
  end if;
  select id, jsonb_build_object('name', coalesce(nullif(raw_user_meta_data->>'full_name', ''), 'QA Researcher'),
      'initials', 'QA') into strict owner_id, person
    from auth.users where lower(email) = lower(qa_email) and email_confirmed_at is not null;
  workspace_key := owner_id || ':projects:user-created';

  insert into public.kv_store_a01f8da9(key, value) values (workspace_key, '[]'::jsonb)
    on conflict (key) do nothing;
  select value into project_list from public.kv_store_a01f8da9 where key = workspace_key for update;
  if jsonb_typeof(project_list) <> 'array' then raise exception 'Unexpected project record format'; end if;

  for sample in select * from (values
    (910000001, '[QA] Campus walking-route shade', 'Environmental Science', 'Active', 'Compare shade coverage for three fictional routes.'),
    (910000002, '[QA] Library wayfinding', 'Education', 'Planning', 'Plan a fictional comparison of shelf signs and catalog search.'),
    (910000003, '[QA] Community events calendar', 'Design', 'Completed', 'Compare fictional list and calendar layouts.')
  ) as values_(id, title, field, status, description) loop
    -- Do not restore/reset fixtures that already exist or replace an unrelated project.
    if exists (select from jsonb_array_elements(project_list) p where p->>'id' = sample.id::text) then continue; end if;
    if exists (select from public.kv_store_a01f8da9 where key in (
      owner_id || ':paper:' || sample.id, owner_id || ':tasks:' || sample.id,
      owner_id || ':resources:' || sample.id, owner_id || ':inbox:' || sample.id,
      owner_id || ':activity:' || sample.id
    )) then continue; end if;

    select jsonb_agg(jsonb_build_object('id', 'section-' || (index - 1), 'title', title,
      'versions', case when index = 1 then jsonb_build_array(jsonb_build_object(
        'versionNumber', 1, 'type', 'link', 'url', 'https://www.w3.org/WAI/fundamentals/',
        'uploadedBy', person->>'name', 'uploadedAt', stamp, 'changeNote', 'QA fixture: example public source'
      )) else '[]'::jsonb end) order by index) into paper
    from unnest(array['Research Proposal', 'Chapter 1 — Introduction', 'Chapter 2 — Review of Literature',
      'Chapter 3 — Methodology', 'Chapter 4 — Results & Discussion', 'Chapter 5 — Conclusions',
      'References', 'Appendices', 'Final Manuscript']) with ordinality as sections(title, index);

    insert into public.kv_store_a01f8da9(key, value) values
      (owner_id || ':paper:' || sample.id, paper),
      (owner_id || ':tasks:' || sample.id, jsonb_build_array(jsonb_build_object(
        'id', 1, 'title', 'Review the research question', 'assignee', person->>'name', 'initials', 'QA',
        'status', case when sample.status = 'Completed' then 'Completed' else 'Pending' end, 'due', due_date, 'priority', 'Medium'
      ))),
      (owner_id || ':resources:' || sample.id, jsonb_build_array(jsonb_build_object(
        'id', 'qa-reference', 'type', 'link', 'title', 'W3C Accessibility Fundamentals',
        'url', 'https://www.w3.org/WAI/fundamentals/', 'category', 'Methodology',
        'addedBy', person->>'name', 'addedAt', stamp
      ))),
      (owner_id || ':inbox:' || sample.id, jsonb_build_array(jsonb_build_object(
        'id', 'qa-note', 'type', 'note', 'title', 'QA review note', 'content', 'List one limitation of the fictional study.',
        'tags', jsonb_build_array('qa'), 'bookmarked', false, 'createdAt', stamp
      ))),
      (owner_id || ':activity:' || sample.id, jsonb_build_array(jsonb_build_object(
        'id', floor(extract(epoch from now()) * 1000)::bigint, 'type', 'resource',
        'author', person->>'name', 'initials', 'QA', 'action', 'added a QA reference',
        'detail', 'W3C Accessibility Fundamentals', 'time', stamp, 'timestamp', stamp
      )));
    project_list := project_list || jsonb_build_array(jsonb_build_object(
      'id', sample.id, 'title', sample.title, 'description', sample.description, 'field', sample.field,
      'status', sample.status, 'progress', case when sample.status = 'Completed' then 100 else 6 end,
      'members', jsonb_build_array(person), 'leader', person, 'createdDate', stamp, 'lastUpdated', stamp,
      'currentMilestone', 'Research Proposal',
      'taskStats', jsonb_build_object('total', 1, 'completed', case when sample.status = 'Completed' then 1 else 0 end)
    ));
  end loop;
  update public.kv_store_a01f8da9 set value = project_list where key = workspace_key;
end;
$seed$;
