import { supabase } from '@/integrations/supabase/client';

export interface MqttTopic {
  id: string;
  topic_name: string;
  topic_type: 'publish' | 'subscribe';
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// Fetch all MQTT topics
export async function fetchMqttTopics(): Promise<MqttTopic[]> {
  const { data, error } = await supabase
    .from('mqtt_topics')
    .select('*')
    .order('topic_type', { ascending: true })
    .order('topic_name', { ascending: true });

  if (error) {
    console.error('Error fetching MQTT topics:', error);
    return [];
  }

  return data as MqttTopic[];
}

// Fetch active topics only (for MQTT connection)
export async function fetchActiveTopics(): Promise<MqttTopic[]> {
  const { data, error } = await supabase
    .from('mqtt_topics')
    .select('*')
    .eq('is_active', true)
    .order('topic_type', { ascending: true });

  if (error) {
    console.error('Error fetching active MQTT topics:', error);
    return [];
  }

  return data as MqttTopic[];
}

// Add a new MQTT topic (admin only)
export async function addMqttTopic(
  topicName: string,
  topicType: 'publish' | 'subscribe',
  description?: string
): Promise<{ success: boolean; error?: string; topic?: MqttTopic }> {
  const { data, error } = await supabase
    .from('mqtt_topics')
    .insert([{
      topic_name: topicName.trim(),
      topic_type: topicType,
      description: description?.trim() || null,
    }])
    .select()
    .single();

  if (error) {
    console.error('Error adding MQTT topic:', error);
    return { success: false, error: error.message };
  }

  return { success: true, topic: data as MqttTopic };
}

// Update an MQTT topic (admin only)
export async function updateMqttTopic(
  id: string,
  updates: Partial<Pick<MqttTopic, 'topic_name' | 'description' | 'is_active'>>
): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase
    .from('mqtt_topics')
    .update(updates)
    .eq('id', id);

  if (error) {
    console.error('Error updating MQTT topic:', error);
    return { success: false, error: error.message };
  }

  return { success: true };
}

// Delete an MQTT topic (admin only)
export async function deleteMqttTopic(
  id: string
): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase
    .from('mqtt_topics')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting MQTT topic:', error);
    return { success: false, error: error.message };
  }

  return { success: true };
}
