-- Orbit — Fix: prevent duplicate habit_occurrences

-- 1. Clean up existing duplicates — keep the most "advanced" row per (habit_id, date).
--    Preferred ordering: completed > skipped > active; then by most recently created.
WITH duplicates AS (
  SELECT id, ROW_NUMBER() OVER (
    PARTITION BY habit_id, date
    ORDER BY
      CASE WHEN completed_at IS NOT NULL THEN 0
           WHEN skipped_at  IS NOT NULL THEN 1
           ELSE 2 END,
      created_at DESC
  ) AS rn
  FROM habit_occurrences
  WHERE deleted_at IS NULL
)
DELETE FROM habit_occurrences
WHERE id IN (SELECT id FROM duplicates WHERE rn > 1);

-- 2. Partial unique index — guarantees at most one active (non-deleted) occurrence
--    per habit per day.  This is the conflict target for INSERT … ON CONFLICT.
CREATE UNIQUE INDEX IF NOT EXISTS idx_habit_occurrences_unique_active
ON habit_occurrences (habit_id, date)
WHERE deleted_at IS NULL;

-- 3. Helper function — insert occurrences safely, ignoring conflicts.
--    Called from the server action via supabase.rpc().
CREATE OR REPLACE FUNCTION ensure_habit_occurrences(
  p_habit_ids uuid[],
  p_date      date
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO habit_occurrences (habit_id, date)
  SELECT unnest(p_habit_ids), p_date
  ON CONFLICT (habit_id, date) WHERE deleted_at IS NULL
  DO NOTHING;
END;
$$;
