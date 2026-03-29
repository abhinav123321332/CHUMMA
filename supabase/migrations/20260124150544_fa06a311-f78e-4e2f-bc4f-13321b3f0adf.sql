-- Enable required extensions for scheduled cleanup
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Schedule cleanup every minute to end inactive sessions
SELECT cron.schedule(
  'cleanup-inactive-sessions',
  '* * * * *', -- every minute
  $$SELECT public.cleanup_inactive_sessions()$$
);