-- Create deposits table for individual deposit history
CREATE TABLE public.deposits (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  material text NOT NULL CHECK (material IN ('plastic', 'metal')),
  points integer NOT NULL,
  session_id text,
  machine_name text,
  created_at timestamptz DEFAULT now() NOT NULL
);

-- Enable RLS
ALTER TABLE public.deposits ENABLE ROW LEVEL SECURITY;

-- Users can view their own deposits
CREATE POLICY "Users can view own deposits"
  ON public.deposits FOR SELECT
  USING (auth.uid() = user_id);

-- Users can insert their own deposits
CREATE POLICY "Users can insert own deposits"
  ON public.deposits FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can delete their own deposits
CREATE POLICY "Users can delete own deposits"
  ON public.deposits FOR DELETE
  USING (auth.uid() = user_id);

-- Admins can view all deposits
CREATE POLICY "Admins can view all deposits"
  ON public.deposits FOR SELECT
  USING (has_role(auth.uid(), 'admin'));