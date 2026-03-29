-- Fix session locking constraint: allow multiple ended sessions per machine,
-- while still enforcing only ONE active session per machine.

-- The existing UNIQUE(machine_name, is_active) prevents having more than one ended session
-- (is_active=false) per machine, which breaks force-stop and inactivity cleanup.
ALTER TABLE public.active_sessions
  DROP CONSTRAINT IF EXISTS active_sessions_machine_name_is_active_key;

-- Defensive: if a standalone index exists with that name, drop it too.
DROP INDEX IF EXISTS public.active_sessions_machine_name_is_active_key;

-- Ensure we have the correct enforcement: one ACTIVE session per machine.
CREATE UNIQUE INDEX IF NOT EXISTS idx_active_session_per_machine
  ON public.active_sessions (machine_name)
  WHERE (is_active = true);
