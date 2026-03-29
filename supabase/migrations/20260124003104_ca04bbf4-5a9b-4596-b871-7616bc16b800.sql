-- Create active_sessions table to track machine session locks
CREATE TABLE public.active_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  machine_name TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_email TEXT NOT NULL,
  user_name TEXT,
  session_id TEXT NOT NULL UNIQUE,
  started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  last_activity_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  is_active BOOLEAN NOT NULL DEFAULT true,
  ended_at TIMESTAMP WITH TIME ZONE,
  ended_by TEXT, -- 'user', 'admin', 'timeout'
  deposit_count INTEGER NOT NULL DEFAULT 0,
  UNIQUE(machine_name, is_active) -- Only one active session per machine
);

-- Create partial unique index to enforce one active session per machine
DROP INDEX IF EXISTS idx_active_session_per_machine;
CREATE UNIQUE INDEX idx_active_session_per_machine 
ON public.active_sessions (machine_name) 
WHERE is_active = true;

-- Enable Row Level Security
ALTER TABLE public.active_sessions ENABLE ROW LEVEL SECURITY;

-- Users can view active sessions (to check if machine is available)
CREATE POLICY "Authenticated users can view active sessions"
ON public.active_sessions
FOR SELECT
USING (auth.uid() IS NOT NULL);

-- Users can insert their own sessions
CREATE POLICY "Users can create own sessions"
ON public.active_sessions
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can update their own sessions (for ending session, updating activity)
CREATE POLICY "Users can update own sessions"
ON public.active_sessions
FOR UPDATE
USING (auth.uid() = user_id);

-- Admins can update any session (for force stop)
CREATE POLICY "Admins can update any session"
ON public.active_sessions
FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role));

-- Admins can delete sessions
CREATE POLICY "Admins can delete sessions"
ON public.active_sessions
FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));

-- Create function to auto-timeout inactive sessions (1 minute)
CREATE OR REPLACE FUNCTION public.cleanup_inactive_sessions()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  cleaned_count INTEGER;
BEGIN
  UPDATE public.active_sessions
  SET 
    is_active = false,
    ended_at = now(),
    ended_by = 'timeout'
  WHERE 
    is_active = true 
    AND last_activity_at < now() - INTERVAL '1 minute';
  
  GET DIAGNOSTICS cleaned_count = ROW_COUNT;
  RETURN cleaned_count;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.cleanup_inactive_sessions() TO authenticated;