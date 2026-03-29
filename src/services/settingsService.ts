import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export interface DepositMethodSettings {
  esp32_capture_enabled: boolean;
  image_upload_enabled: boolean;
  flask_server_url: string;
}

export interface FeedbackSettings {
  sound_enabled: boolean;
  haptic_enabled: boolean;
  sound_volume: number;
}

const DEFAULT_FEEDBACK_SETTINGS: FeedbackSettings = {
  sound_enabled: true,
  haptic_enabled: true,
  sound_volume: 70,
};

export const fetchDepositMethodSettings = async (): Promise<DepositMethodSettings> => {
  const { data, error } = await supabase
    .from("app_settings")
    .select("setting_value")
    .eq("setting_key", "deposit_methods")
    .single();

  if (error) {
    console.error("Error fetching deposit method settings:", error);
    return {
      esp32_capture_enabled: true,
      image_upload_enabled: true,
      flask_server_url: "http://localhost:5000",
    };
  }

  const value = data.setting_value as Record<string, unknown>;
  return {
    esp32_capture_enabled: Boolean(value?.esp32_capture_enabled ?? true),
    image_upload_enabled: Boolean(value?.image_upload_enabled ?? true),
    flask_server_url: String(value?.flask_server_url ?? "http://localhost:5000"),
  };
};

export const updateDepositMethodSettings = async (
  settings: DepositMethodSettings
): Promise<{ success: boolean; error?: string }> => {
  const settingValue: Json = {
    esp32_capture_enabled: settings.esp32_capture_enabled,
    image_upload_enabled: settings.image_upload_enabled,
    flask_server_url: settings.flask_server_url,
  };

  const { error } = await supabase
    .from("app_settings")
    .update({ setting_value: settingValue })
    .eq("setting_key", "deposit_methods");

  if (error) {
    console.error("Error updating deposit method settings:", error);
    return { success: false, error: error.message };
  }

  return { success: true };
};

// Feedback settings
export const fetchFeedbackSettings = async (): Promise<FeedbackSettings> => {
  const { data, error } = await supabase
    .from("app_settings")
    .select("setting_value")
    .eq("setting_key", "feedback_settings")
    .single();

  if (error) {
    console.error("Error fetching feedback settings:", error);
    return DEFAULT_FEEDBACK_SETTINGS;
  }

  const value = data.setting_value as Record<string, unknown>;
  return {
    sound_enabled: Boolean(value?.sound_enabled ?? true),
    haptic_enabled: Boolean(value?.haptic_enabled ?? true),
    sound_volume: Number(value?.sound_volume ?? 70),
  };
};

export const updateFeedbackSettings = async (
  settings: FeedbackSettings
): Promise<{ success: boolean; error?: string }> => {
  const settingValue: Json = {
    sound_enabled: settings.sound_enabled,
    haptic_enabled: settings.haptic_enabled,
    sound_volume: settings.sound_volume,
  };

  // Try to update first
  const { data: existing } = await supabase
    .from("app_settings")
    .select("id")
    .eq("setting_key", "feedback_settings")
    .single();

  if (existing) {
    const { error } = await supabase
      .from("app_settings")
      .update({ setting_value: settingValue })
      .eq("setting_key", "feedback_settings");

    if (error) {
      console.error("Error updating feedback settings:", error);
      return { success: false, error: error.message };
    }
  } else {
    // Insert if doesn't exist
    const { error } = await supabase
      .from("app_settings")
      .insert({
        setting_key: "feedback_settings",
        setting_value: settingValue,
        description: "Sound and haptic feedback settings for deposits",
      });

    if (error) {
      console.error("Error inserting feedback settings:", error);
      return { success: false, error: error.message };
    }
  }

  return { success: true };
};
