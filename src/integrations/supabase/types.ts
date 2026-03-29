export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      active_sessions: {
        Row: {
          deposit_count: number
          ended_at: string | null
          ended_by: string | null
          id: string
          is_active: boolean
          last_activity_at: string
          machine_name: string
          session_id: string
          started_at: string
          user_email: string
          user_id: string
          user_name: string | null
        }
        Insert: {
          deposit_count?: number
          ended_at?: string | null
          ended_by?: string | null
          id?: string
          is_active?: boolean
          last_activity_at?: string
          machine_name: string
          session_id: string
          started_at?: string
          user_email: string
          user_id: string
          user_name?: string | null
        }
        Update: {
          deposit_count?: number
          ended_at?: string | null
          ended_by?: string | null
          id?: string
          is_active?: boolean
          last_activity_at?: string
          machine_name?: string
          session_id?: string
          started_at?: string
          user_email?: string
          user_id?: string
          user_name?: string | null
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          created_at: string
          description: string | null
          id: string
          setting_key: string
          setting_value: Json
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          setting_key: string
          setting_value?: Json
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          setting_key?: string
          setting_value?: Json
          updated_at?: string
        }
        Relationships: []
      }
      deposits: {
        Row: {
          created_at: string
          id: string
          machine_name: string | null
          material: string
          points: number
          session_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          machine_name?: string | null
          material: string
          points: number
          session_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          machine_name?: string | null
          material?: string
          points?: number
          session_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      mqtt_config: {
        Row: {
          backup_broker_url: string | null
          broker_url: string
          created_at: string
          id: string
          is_active: boolean
          keep_alive_seconds: number
          max_reconnect_attempts: number
          password_encrypted: string | null
          qos_level: number
          reconnect_interval_ms: number
          topic_prefix: string
          updated_at: string
          username: string | null
        }
        Insert: {
          backup_broker_url?: string | null
          broker_url?: string
          created_at?: string
          id?: string
          is_active?: boolean
          keep_alive_seconds?: number
          max_reconnect_attempts?: number
          password_encrypted?: string | null
          qos_level?: number
          reconnect_interval_ms?: number
          topic_prefix?: string
          updated_at?: string
          username?: string | null
        }
        Update: {
          backup_broker_url?: string | null
          broker_url?: string
          created_at?: string
          id?: string
          is_active?: boolean
          keep_alive_seconds?: number
          max_reconnect_attempts?: number
          password_encrypted?: string | null
          qos_level?: number
          reconnect_interval_ms?: number
          topic_prefix?: string
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      mqtt_connection_logs: {
        Row: {
          broker_url: string
          created_at: string
          error_message: string | null
          event_type: string
          id: string
          machine_name: string | null
          metadata: Json | null
          user_id: string | null
        }
        Insert: {
          broker_url: string
          created_at?: string
          error_message?: string | null
          event_type: string
          id?: string
          machine_name?: string | null
          metadata?: Json | null
          user_id?: string | null
        }
        Update: {
          broker_url?: string
          created_at?: string
          error_message?: string | null
          event_type?: string
          id?: string
          machine_name?: string | null
          metadata?: Json | null
          user_id?: string | null
        }
        Relationships: []
      }
      mqtt_topics: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          topic_name: string
          topic_type: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          topic_name: string
          topic_type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          topic_name?: string
          topic_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          department: string | null
          email: string
          id: string
          metal_deposits: number
          name: string | null
          plastic_deposits: number
          seed_coins: number
          total_points: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          department?: string | null
          email: string
          id: string
          metal_deposits?: number
          name?: string | null
          plastic_deposits?: number
          seed_coins?: number
          total_points?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          department?: string | null
          email?: string
          id?: string
          metal_deposits?: number
          name?: string | null
          plastic_deposits?: number
          seed_coins?: number
          total_points?: number
          updated_at?: string
        }
        Relationships: []
      }
      reward_claims: {
        Row: {
          claimed_at: string
          id: string
          machine_name: string
          mqtt_published: boolean
          seed_coins_awarded: number
          session_id: string
          user_id: string
        }
        Insert: {
          claimed_at?: string
          id?: string
          machine_name: string
          mqtt_published?: boolean
          seed_coins_awarded?: number
          session_id: string
          user_id: string
        }
        Update: {
          claimed_at?: string
          id?: string
          machine_name?: string
          mqtt_published?: boolean
          seed_coins_awarded?: number
          session_id?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      cleanup_inactive_sessions: { Args: never; Returns: number }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
