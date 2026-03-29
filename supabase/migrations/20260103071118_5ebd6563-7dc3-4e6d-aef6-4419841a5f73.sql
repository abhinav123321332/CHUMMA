-- Create app_settings table for admin-controlled features
CREATE TABLE public.app_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  setting_key text NOT NULL UNIQUE,
  setting_value jsonb NOT NULL DEFAULT '{}'::jsonb,
  description text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- Policies for app_settings
CREATE POLICY "Admins can manage app settings"
ON public.app_settings
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated users can view app settings"
ON public.app_settings
FOR SELECT
USING (auth.uid() IS NOT NULL);

-- Insert default deposit method settings
INSERT INTO public.app_settings (setting_key, setting_value, description)
VALUES (
  'deposit_methods',
  '{"esp32_capture_enabled": true, "image_upload_enabled": true}'::jsonb,
  'Controls which deposit methods are available to users'
);

-- Trigger for updated_at
CREATE TRIGGER update_app_settings_updated_at
BEFORE UPDATE ON public.app_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();