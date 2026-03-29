import { supabase } from '@/integrations/supabase/client';

export interface MqttDbConfig {
  id: string;
  broker_url: string;
  backup_broker_url: string | null;
  username: string | null;
  password_encrypted: string | null;
  topic_prefix: string;
  keep_alive_seconds: number;
  reconnect_interval_ms: number;
  max_reconnect_attempts: number;
  qos_level: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ConnectionLog {
  id: string;
  event_type: 'connect' | 'disconnect' | 'reconnect' | 'error' | 'failover';
  broker_url: string;
  machine_name: string | null;
  user_id: string | null;
  error_message: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

// Fetch MQTT configuration (any config, not just active)
export async function fetchMqttConfig(): Promise<MqttDbConfig | null> {
  // First try to get active config
  const { data: activeData, error: activeError } = await supabase
    .from('mqtt_config')
    .select('*')
    .eq('is_active', true)
    .limit(1)
    .maybeSingle();

  if (activeData) {
    return activeData as MqttDbConfig;
  }

  // If no active config, get the most recent config
  const { data, error } = await supabase
    .from('mqtt_config')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error('Error fetching MQTT config:', error);
    return null;
  }

  return data as MqttDbConfig;
}

// Update MQTT configuration (admin only)
export async function updateMqttConfig(
  id: string,
  updates: Partial<Omit<MqttDbConfig, 'id' | 'created_at' | 'updated_at'>>
): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase
    .from('mqtt_config')
    .update(updates)
    .eq('id', id);

  if (error) {
    console.error('Error updating MQTT config:', error);
    return { success: false, error: error.message };
  }

  return { success: true };
}

// Log connection event
export async function logConnectionEvent(
  eventType: ConnectionLog['event_type'],
  brokerUrl: string,
  machineName?: string,
  userId?: string,
  errorMessage?: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  const { error } = await supabase
    .from('mqtt_connection_logs')
    .insert([{
      event_type: eventType,
      broker_url: brokerUrl,
      machine_name: machineName || null,
      user_id: userId || null,
      error_message: errorMessage || null,
      metadata: (metadata || {}) as unknown as { [key: string]: string | number | boolean | null },
    }]);

  if (error) {
    console.error('Error logging connection event:', error);
  }
}

// Fetch connection logs (admin only)
export async function fetchConnectionLogs(
  limit: number = 50,
  eventType?: ConnectionLog['event_type']
): Promise<ConnectionLog[]> {
  let query = supabase
    .from('mqtt_connection_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (eventType) {
    query = query.eq('event_type', eventType);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching connection logs:', error);
    return [];
  }

  return data as ConnectionLog[];
}

// Get connection statistics (admin only)
export async function getConnectionStats(): Promise<{
  totalConnections: number;
  totalErrors: number;
  totalFailovers: number;
  recentErrors: ConnectionLog[];
}> {
  const [connectResult, errorResult, failoverResult, recentErrorsResult] = await Promise.all([
    supabase
      .from('mqtt_connection_logs')
      .select('*', { count: 'exact', head: true })
      .eq('event_type', 'connect'),
    supabase
      .from('mqtt_connection_logs')
      .select('*', { count: 'exact', head: true })
      .eq('event_type', 'error'),
    supabase
      .from('mqtt_connection_logs')
      .select('*', { count: 'exact', head: true })
      .eq('event_type', 'failover'),
    supabase
      .from('mqtt_connection_logs')
      .select('*')
      .eq('event_type', 'error')
      .order('created_at', { ascending: false })
      .limit(5),
  ]);

  return {
    totalConnections: connectResult.count || 0,
    totalErrors: errorResult.count || 0,
    totalFailovers: failoverResult.count || 0,
    recentErrors: (recentErrorsResult.data as ConnectionLog[]) || [],
  };
}

// Clear all connection logs (admin only)
export async function clearConnectionLogs(): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase
    .from('mqtt_connection_logs')
    .delete()
    .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all rows

  if (error) {
    console.error('Error clearing connection logs:', error);
    return { success: false, error: error.message };
  }

  return { success: true };
}