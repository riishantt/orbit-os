-- Learning setup: learning_resources and course_units tables

create table if not exists learning_resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  type text check (type in ('playlist', 'course', 'paper', 'pdf', 'article', 'book', 'other')) not null default 'course',
  status text check (status in ('not_started', 'in_progress', 'completed', 'archived')) not null default 'not_started',
  url text,
  description text,
  total_units int default 0,
  total_minutes numeric default 0,
  target_date date,
  preferred_time_block time_block_enum not null default 'afternoon',
  task_category_id uuid references categories(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists course_units (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references learning_resources(id) on delete cascade,
  unit_number int not null default 1,
  title text not null,
  duration_minutes numeric default 0,
  transcript_summary text,
  status text check (status in ('not_started', 'in_progress', 'completed')) not null default 'not_started',
  scheduled_date date,
  task_id uuid references tasks(id) on delete set null,
  task_occurrence_id uuid references task_occurrences(id) on delete set null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_learning_resources_status on learning_resources(status) where deleted_at is null;
create index if not exists idx_course_units_resource_id on course_units(resource_id) where deleted_at is null;
