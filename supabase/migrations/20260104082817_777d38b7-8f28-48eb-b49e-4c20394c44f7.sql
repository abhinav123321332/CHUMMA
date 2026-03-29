-- Allow all authenticated users to view all profiles for leaderboard (read-only access to ranking data)
CREATE POLICY "All authenticated users can view profiles for leaderboard"
ON public.profiles
FOR SELECT
USING (auth.uid() IS NOT NULL);