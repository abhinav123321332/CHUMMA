import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type Profile = Database["public"]["Tables"]["profiles"]["Row"];

interface UseRealtimeProfilesOptions {
  onInsert?: (profile: Profile) => void;
  onUpdate?: (profile: Profile) => void;
  onDelete?: (oldProfile: Profile) => void;
  onChange?: () => void;
}

export function useRealtimeProfiles(options: UseRealtimeProfilesOptions) {
  const { onInsert, onUpdate, onDelete, onChange } = options;

  useEffect(() => {
    const channel = supabase
      .channel("profiles-realtime")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "profiles",
        },
        (payload) => {
          console.log("Profile inserted:", payload.new);
          onInsert?.(payload.new as Profile);
          onChange?.();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "profiles",
        },
        (payload) => {
          console.log("Profile updated:", payload.new);
          onUpdate?.(payload.new as Profile);
          onChange?.();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "profiles",
        },
        (payload) => {
          console.log("Profile deleted:", payload.old);
          onDelete?.(payload.old as Profile);
          onChange?.();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [onInsert, onUpdate, onDelete, onChange]);
}
