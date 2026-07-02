-- Orbit — Phase 1: Foundation schema
-- Single-user app: no user_id column anywhere, no Supabase Auth, no RLS policies
-- (RLS is enabled with zero policies on every table as defense-in-depth — the
-- app only ever talks to Postgres through the server-side secret key, which
-- bypasses RLS; this just guarantees the anon/public key can never read or
-- write anything if it's ever exposed by a future client-side feature).

create extension if not exists pgcrypto;

-- ============================================================================
-- Enums
-- ============================================================================

create type priority_enum as enum ('low', 'medium', 'high');
create type time_block_enum as enum ('morning', 'afternoon', 'evening', 'night');
create type course_unit_type_enum as enum ('video', 'page', 'chapter', 'section', 'custom');
create type created_by_enum as enum ('user', 'ai');
create type attachment_type_enum as enum ('file', 'image', 'link');
create type actor_enum as enum ('user', 'ai');
create type goal_status_enum as enum ('active', 'achieved', 'archived');
create type goal_entity_type_enum as enum ('category', 'subcategory', 'sub_subcategory', 'task');
create type memory_category_enum as enum ('personal_profile', 'preference', 'active_context', 'behavioral', 'ai_observation');
create type suggestion_type_enum as enum ('archived_task', 'schedule_change', 'insight', 'coaching', 'other');
create type suggestion_status_enum as enum ('pending', 'accepted', 'dismissed', 'later');
create type report_type_enum as enum ('daily_briefing', 'eod_review', 'weekly_review');
create type briefing_style_enum as enum ('compact', 'standard', 'detailed', 'executive');
create type notification_priority_enum as enum ('normal', 'silent', 'high');

-- ============================================================================
-- Shared trigger: keep updated_at current
-- ============================================================================

create function set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- ============================================================================
-- 5.1 Category hierarchy (fixed 3 levels)
-- ============================================================================

create table categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  color text,
  sort_order int not null default 0,
  icon text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table subcategories (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references categories(id),
  name text not null,
  color text,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table sub_subcategories (
  id uuid primary key default gen_random_uuid(),
  subcategory_id uuid not null references subcategories(id),
  name text not null,
  color text,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Per-time-block category ordering on Daily Flow (§5.1)
create table category_time_block_order (
  category_id uuid not null references categories(id),
  time_block time_block_enum not null,
  sort_order int not null default 0,
  primary key (category_id, time_block)
);

create index idx_categories_active on categories (sort_order) where deleted_at is null;
create index idx_subcategories_category on subcategories (category_id) where deleted_at is null;
create index idx_sub_subcategories_subcategory on sub_subcategories (subcategory_id) where deleted_at is null;

-- ============================================================================
-- 5.2 Tasks
-- ============================================================================

create table tasks (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category_id uuid not null references categories(id),
  subcategory_id uuid references subcategories(id),
  sub_subcategory_id uuid references sub_subcategories(id),
  priority priority_enum not null default 'medium',
  context text,
  archived boolean not null default false,
  archived_at timestamptz,
  -- course-tracking fields (nullable; used when task represents a course, typically under Learning)
  course_total_units int,
  course_unit_type course_unit_type_enum,
  course_total_hours numeric,
  course_target_date date,
  course_current_progress numeric,
  course_source_url text,
  created_by created_by_enum not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create trigger tasks_set_updated_at
  before update on tasks
  for each row execute function set_updated_at();

create table attachments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks(id),
  type attachment_type_enum not null,
  url text not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table task_occurrences (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks(id),
  date date not null,
  time_block time_block_enum not null,
  completed_at timestamptz,
  reminder_offsets int[],
  -- alongside reminder_offsets per §5.10: tracks which offsets have already fired
  reminder_sent_at timestamptz[] not null default '{}',
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index idx_tasks_category on tasks (category_id) where deleted_at is null;
create index idx_tasks_active on tasks (archived) where deleted_at is null;
create index idx_attachments_task on attachments (task_id) where deleted_at is null;
create index idx_task_occurrences_task on task_occurrences (task_id) where deleted_at is null;
create index idx_task_occurrences_date_block on task_occurrences (date, time_block) where deleted_at is null;

-- ============================================================================
-- 5.3 Habits
-- ============================================================================

create table habits (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  time_block time_block_enum not null,
  days_of_week int[] not null default '{0,1,2,3,4,5,6}',
  color text,
  context text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table habit_occurrences (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references habits(id),
  date date not null,
  completed_at timestamptz,
  skipped_at timestamptz,
  skip_reason text,
  reminder_offsets int[],
  reminder_sent_at timestamptz[] not null default '{}',
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index idx_habits_active on habits (time_block) where deleted_at is null;
create index idx_habit_occurrences_habit on habit_occurrences (habit_id) where deleted_at is null;
create index idx_habit_occurrences_date on habit_occurrences (date) where deleted_at is null;

-- ============================================================================
-- 5.4 Goals & Relationships
-- ============================================================================

create table goals (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  target_date date,
  status goal_status_enum not null default 'active',
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table goal_links (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references goals(id),
  entity_type goal_entity_type_enum not null,
  entity_id uuid not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- General entity-to-entity graph (task<->project, project<->client, book<->course, etc).
-- Deliberately separate from goal_links — different lifecycle and query patterns.
create table relationships (
  id uuid primary key default gen_random_uuid(),
  from_type text not null,
  from_id uuid not null,
  to_type text not null,
  to_id uuid not null,
  label text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index idx_goal_links_goal on goal_links (goal_id) where deleted_at is null;
create index idx_goal_links_entity on goal_links (entity_type, entity_id) where deleted_at is null;
create index idx_relationships_from on relationships (from_type, from_id) where deleted_at is null;
create index idx_relationships_to on relationships (to_type, to_id) where deleted_at is null;

-- ============================================================================
-- 5.5 Activity log — single source for Dashboard "Recent Activity",
-- Activity Log page, and Notification Center. Written by every mutation.
-- ============================================================================

create table events (
  id uuid primary key default gen_random_uuid(),
  actor actor_enum not null,
  action text not null,
  entity_type text,
  entity_id uuid,
  summary text not null,
  metadata jsonb,
  created_at timestamptz not null default now()
);

create index idx_events_created_at on events (created_at desc);
create index idx_events_entity on events (entity_type, entity_id);

-- ============================================================================
-- 5.6 Trash
-- ============================================================================

create table trash_index (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null,
  entity_id uuid not null,
  name_snapshot text not null,
  original_location jsonb,
  deleted_by actor_enum not null,
  reason text,
  deleted_at timestamptz not null default now(),
  purge_at timestamptz
);

create index idx_trash_index_purge_at on trash_index (purge_at);
create index idx_trash_index_entity on trash_index (entity_type, entity_id);

-- ============================================================================
-- 5.7 Memory
-- ============================================================================

create table memories (
  id uuid primary key default gen_random_uuid(),
  category memory_category_enum not null,
  content text not null,
  confidence_score int,
  source_summary text,
  learned_from_days int,
  first_learned_at timestamptz not null default now(),
  last_confirmed_at timestamptz not null default now(),
  pinned boolean not null default false,
  locked boolean not null default false,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index idx_memories_category on memories (category) where deleted_at is null;

-- ============================================================================
-- 5.8 AI suggestions & explainability
-- ============================================================================

create table ai_suggestions (
  id uuid primary key default gen_random_uuid(),
  type suggestion_type_enum not null,
  title text not null,
  description text not null,
  reasoning jsonb not null,
  status suggestion_status_enum not null default 'pending',
  related_entity_type text,
  related_entity_id uuid,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index idx_ai_suggestions_status on ai_suggestions (status) where deleted_at is null;

-- ============================================================================
-- 5.9 Briefings & reviews (one table, discriminated by type)
-- ============================================================================

create table reports (
  id uuid primary key default gen_random_uuid(),
  type report_type_enum not null,
  period_date date not null,
  content jsonb not null,
  eod_responses jsonb,
  created_at timestamptz not null default now(),
  unique (type, period_date)
);

create index idx_reports_type_period on reports (type, period_date desc);

-- ============================================================================
-- 5.10 Notifications
-- ============================================================================

create table notification_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 5.11 Settings (single row — this is a single-user app)
-- ============================================================================

create table settings (
  id boolean primary key default true,
  constraint settings_is_singleton check (id),
  pin_hash text,
  pin_enabled boolean not null default true,
  failed_pin_attempts int not null default 0,
  pin_locked_until timestamptz,
  auto_lock_timeout_minutes int,
  time_block_hours jsonb not null default '{"morning":[5,12],"afternoon":[12,17],"evening":[17,21],"night":[21,5]}',
  default_reminder_offset int not null default 10,
  briefing_style briefing_style_enum not null default 'standard',
  quiet_hours jsonb not null default '{"start":"22:30","end":"06:30"}',
  notification_priority_default notification_priority_enum not null default 'normal',
  developer_mode boolean not null default false,
  trash_auto_cleanup_days int default 90,
  openrouter_model_id text,
  openrouter_api_key text,
  groq_api_key text,
  updated_at timestamptz not null default now()
);

create trigger settings_set_updated_at
  before update on settings
  for each row execute function set_updated_at();

insert into settings (id) values (true);

-- ============================================================================
-- Row Level Security — enabled everywhere, zero policies (deny-all).
-- The app's only Postgres client uses the secret key (bypasses RLS). This
-- exists solely so an anon/publishable key can never read/write anything if
-- one is introduced by a future client-side feature.
-- ============================================================================

alter table categories enable row level security;
alter table subcategories enable row level security;
alter table sub_subcategories enable row level security;
alter table category_time_block_order enable row level security;
alter table tasks enable row level security;
alter table attachments enable row level security;
alter table task_occurrences enable row level security;
alter table habits enable row level security;
alter table habit_occurrences enable row level security;
alter table goals enable row level security;
alter table goal_links enable row level security;
alter table relationships enable row level security;
alter table events enable row level security;
alter table trash_index enable row level security;
alter table memories enable row level security;
alter table ai_suggestions enable row level security;
alter table reports enable row level security;
alter table notification_subscriptions enable row level security;
alter table settings enable row level security;
