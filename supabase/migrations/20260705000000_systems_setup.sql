-- Systems feature migration

create table if not exists systems (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz null
);

create table if not exists system_steps (
  id uuid primary key default gen_random_uuid(),
  system_id uuid not null references systems(id) on delete cascade,
  text text not null,
  is_completed boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists systems_created_at_idx on systems(created_at desc) where deleted_at is null;
create index if not exists system_steps_system_id_sort_order_idx on system_steps(system_id, sort_order asc);

-- Update soft_delete_entity function to allow soft-deleting systems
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
    'notes', 'systems'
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

-- Update restore_entity function to allow restoring systems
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
    'notes', 'systems'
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
