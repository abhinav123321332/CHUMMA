-- Create table for MQTT topics
CREATE TABLE public.mqtt_topics (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  topic_name TEXT NOT NULL,
  topic_type TEXT NOT NULL CHECK (topic_type IN ('publish', 'subscribe')),
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.mqtt_topics ENABLE ROW LEVEL SECURITY;

-- Admin policies
CREATE POLICY "Admins can view mqtt topics"
  ON public.mqtt_topics
  FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert mqtt topics"
  ON public.mqtt_topics
  FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update mqtt topics"
  ON public.mqtt_topics
  FOR UPDATE
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete mqtt topics"
  ON public.mqtt_topics
  FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Users can view active topics (needed for MQTT connection)
CREATE POLICY "Users can view active mqtt topics"
  ON public.mqtt_topics
  FOR SELECT
  USING (is_active = true);

-- Trigger for updated_at
CREATE TRIGGER update_mqtt_topics_updated_at
  BEFORE UPDATE ON public.mqtt_topics
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default topics
INSERT INTO public.mqtt_topics (topic_name, topic_type, description) VALUES
  ('greenark/+/status', 'subscribe', 'Machine status updates'),
  ('greenark/+/deposit', 'subscribe', 'Deposit notifications'),
  ('greenark/+/command', 'publish', 'Commands to machines');