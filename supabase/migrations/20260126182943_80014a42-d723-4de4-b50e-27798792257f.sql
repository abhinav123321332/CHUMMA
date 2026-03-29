-- Add seed_coins column to profiles table
ALTER TABLE public.profiles
ADD COLUMN seed_coins integer NOT NULL DEFAULT 0;

-- Create a table to track reward claims for audit purposes
CREATE TABLE public.reward_claims (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  session_id text NOT NULL,
  machine_name text NOT NULL,
  seed_coins_awarded integer NOT NULL DEFAULT 1,
  claimed_at timestamp with time zone NOT NULL DEFAULT now(),
  mqtt_published boolean NOT NULL DEFAULT false
);

-- Enable RLS
ALTER TABLE public.reward_claims ENABLE ROW LEVEL SECURITY;

-- Users can view their own reward claims
CREATE POLICY "Users can view own reward claims"
ON public.reward_claims
FOR SELECT
USING (auth.uid() = user_id);

-- Users can insert their own reward claims
CREATE POLICY "Users can insert own reward claims"
ON public.reward_claims
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Admins can view all reward claims
CREATE POLICY "Admins can view all reward claims"
ON public.reward_claims
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- Create index for efficient queries
CREATE INDEX idx_reward_claims_user_id ON public.reward_claims(user_id);
CREATE INDEX idx_reward_claims_session_id ON public.reward_claims(session_id);