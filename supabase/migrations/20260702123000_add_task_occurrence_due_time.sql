alter table task_occurrences
  add column due_time time;

create index idx_task_occurrences_date_due_time
  on task_occurrences (date, due_time)
  where deleted_at is null and due_time is not null;
