-- Allow all authenticated users to view MQTT config (read-only)
CREATE POLICY "Authenticated users can view mqtt config"
ON public.mqtt_config
FOR SELECT
USING (auth.uid() IS NOT NULL);