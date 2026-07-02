-- Orbit — Phase 1: soft-delete convention functions
-- Atomically pairs a soft-delete (or restore) on an entity table with the
-- matching trash_index row, so callers never have to hand-roll the two-step
-- write themselves (§5.6).

create function soft_delete_entity(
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
  v_allowed_tables text[] := array[
    'categories', 'subcategories', 'sub_subcategories',
    'tasks', 'attachments', 'task_occurrences',
    'habits', 'habit_occurrences',
    'goals', 'goal_links', 'relationships',
    'memories', 'ai_suggestions'
  ];
begin
  if not (p_table = any(v_allowed_tables)) then
    raise exception 'soft_delete_entity: table % is not soft-deletable', p_table;
  end if;

  execute format('update %I set deleted_at = now() where id = $1 and deleted_at is null', p_table)
    using p_id;

  if not found then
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
$$ language plpgsql;

create function restore_entity(p_trash_id uuid) returns void as $$
declare
  v_table text;
  v_entity_id uuid;
  v_allowed_tables text[] := array[
    'categories', 'subcategories', 'sub_subcategories',
    'tasks', 'attachments', 'task_occurrences',
    'habits', 'habit_occurrences',
    'goals', 'goal_links', 'relationships',
    'memories', 'ai_suggestions'
  ];
  v_entity_type text;
begin
  select entity_type, entity_id into v_entity_type, v_entity_id
  from trash_index where id = p_trash_id;

  if not found then
    raise exception 'restore_entity: trash_index row % not found', p_trash_id;
  end if;

  -- entity_type values match table names 1:1 for every table in the allowlist.
  v_table := v_entity_type;

  if not (v_table = any(v_allowed_tables)) then
    raise exception 'restore_entity: entity_type % is not a restorable table', v_entity_type;
  end if;

  execute format('update %I set deleted_at = null where id = $1', v_table)
    using v_entity_id;

  delete from trash_index where id = p_trash_id;
end;
$$ language plpgsql;
