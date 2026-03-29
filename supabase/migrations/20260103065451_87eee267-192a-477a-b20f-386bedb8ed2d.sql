-- Add DELETE policy for mqtt_connection_logs so admins can clear logs
CREATE POLICY "Admins can delete connection logs" 
ON public.mqtt_connection_logs 
FOR DELETE 
USING (has_role(auth.uid(), 'admin'::app_role));