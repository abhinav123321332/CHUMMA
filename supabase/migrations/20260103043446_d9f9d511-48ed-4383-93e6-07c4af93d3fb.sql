-- Create mqtt_config table for admin-managed broker configuration
CREATE TABLE public.mqtt_config (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  broker_url TEXT NOT NULL DEFAULT 'wss://broker.hivemq.com:8884/mqtt',
  backup_broker_url TEXT,
  username TEXT,
  password_encrypted TEXT,
  topic_prefix TEXT NOT NULL DEFAULT 'greenark',
  keep_alive_seconds INTEGER NOT NULL DEFAULT 60,
  reconnect_interval_ms INTEGER NOT NULL DEFAULT 5000,
  max_reconnect_attempts INTEGER NOT NULL DEFAULT 10,
  qos_level INTEGER NOT NULL DEFAULT 1 CHECK (qos_level >= 0 AND qos_level <= 2),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.mqtt_config ENABLE ROW LEVEL SECURITY;

-- Only admins can view and manage MQTT configuration
CREATE POLICY "Admins can view mqtt config"
ON public.mqtt_config
FOR SELECT
USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert mqtt config"
ON public.mqtt_config
FOR INSERT
WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update mqtt config"
ON public.mqtt_config
FOR UPDATE
USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete mqtt config"
ON public.mqtt_config
FOR DELETE
USING (has_role(auth.uid(), 'admin'));

-- Trigger for automatic timestamp updates
CREATE TRIGGER update_mqtt_config_updated_at
BEFORE UPDATE ON public.mqtt_config
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default configuration
INSERT INTO public.mqtt_config (
  broker_url,
  backup_broker_url,
  topic_prefix,
  keep_alive_seconds,
  reconnect_interval_ms,
  max_reconnect_attempts,
  qos_level
) VALUES (
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://test.mosquitto.org:8081/mqtt',
  'greenark',
  60,
  5000,
  10,
  1
);

-- Create mqtt_connection_logs table for monitoring
CREATE TABLE public.mqtt_connection_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  event_type TEXT NOT NULL CHECK (event_type IN ('connect', 'disconnect', 'reconnect', 'error', 'failover')),
  broker_url TEXT NOT NULL,
  machine_name TEXT,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  error_message TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security for logs
ALTER TABLE public.mqtt_connection_logs ENABLE ROW LEVEL SECURITY;

-- Only admins can view connection logs
CREATE POLICY "Admins can view connection logs"
ON public.mqtt_connection_logs
FOR SELECT
USING (has_role(auth.uid(), 'admin'));

-- Authenticated users can insert their own logs
CREATE POLICY "Users can insert own connection logs"
ON public.mqtt_connection_logs
FOR INSERT
WITH CHECK (auth.uid() = user_id OR user_id IS NULL);