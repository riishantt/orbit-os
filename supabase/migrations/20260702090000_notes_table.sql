-- Orbit — Notes Feature Migration

create table if not exists notes (
  id uuid primary key default gen_random_uuid(),
  content text not null,
  status text not null default 'unresolved' check (status in ('unresolved','sent_to_ai','resolved')),
  source text not null default 'ai_uncategorized' check (source in ('ai_uncategorized','manual')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz null,
  deleted_at timestamptz null,
  resolved_entity_type text null,
  resolved_entity_id uuid null,
  resolved_entity_name text null,
  ai_question text null
);

create index if not exists notes_status_idx on notes(status) where deleted_at is null;
create index if not exists notes_created_at_idx on notes(created_at desc) where deleted_at is null;

-- Update soft_delete_entity function to allow soft-deleting notes
create or replace function soft_delete_entity(
  p_table text,
  p_id uuid,
  p_entity_type text,
  p_name_snapshot text,
  p_original_location jsonb,
  p_deleted_by actor_enum,
  p_reason text,
  p_purge_at timestamptz
) returns uuid as $$
declare
  v_trash_id uuid;
  v_count int;
  v_allowed_tables text[] := array[
    'categories', 'subcategories', 'sub_subcategories',
    'tasks', 'attachments', 'task_occurrences',
    'habits', 'habit_occurrences',
    'goals', 'goal_links', 'relationships',
    'memories', 'ai_suggestions',
    'notes'
  ];
begin
  if not (p_table = any(v_allowed_tables)) then
    raise exception 'soft_delete_entity: table % is not soft-deletable', p_table;
  end if;

  execute format('update %I set deleted_at = now() where id = $1 and deleted_at is null', p_table)
    using p_id;

  get diagnostics v_count = row_count;

  if v_count = 0 then
    raise exception 'soft_delete_entity: % row % not found or already deleted', p_table, p_id;
  end if;

  insert into trash_index (
    entity_type, entity_id, name_snapshot, original_location, deleted_by, reason, purge_at
  ) values (
    p_entity_type, p_id, p_name_snapshot, p_original_location, p_deleted_by, p_reason, p_purge_at
  )
  returning id into v_trash_id;

  return v_trash_id;
end;
$$ language plpgsql security definer;

-- Update restore_entity function to allow restoring notes
create or replace function restore_entity(p_trash_id uuid) returns void as $$
declare
  v_table text;
  v_entity_id uuid;
  v_count int;
  v_allowed_tables text[] := array[
    'categories', 'subcategories', 'sub_subcategories',
    'tasks', 'attachments', 'task_occurrences',
    'habits', 'habit_occurrences',
    'goals', 'goal_links', 'relationships',
    'memories', 'ai_suggestions',
    'notes'
  ];
  v_entity_type text;
begin
  select entity_type, entity_id into v_entity_type, v_entity_id
  from trash_index where id = p_trash_id;

  if not found then
    raise exception 'restore_entity: trash_index row % not found', p_trash_id;
  end if;

  v_table := v_entity_type;

  if not (v_table = any(v_allowed_tables)) then
    raise exception 'restore_entity: entity_type % is not a restorable table', v_entity_type;
  end if;

  execute format('update %I set deleted_at = null where id = $1', v_table)
    using v_entity_id;

  get diagnostics v_count = row_count;

  if v_count = 0 then
    raise exception 'restore_entity: % row % not found during restore', v_table, v_entity_id;
  end if;

  delete from trash_index where id = p_trash_id;
end;
$$ language plpgsql security definer;
