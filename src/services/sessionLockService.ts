import { supabase } from "@/integrations/supabase/client";

export interface ActiveSession {
  id: string;
  machine_name: string;
  user_id: string;
  user_email: string;
  user_name: string | null;
  session_id: string;
  started_at: string;
  last_activity_at: string;
  is_active: boolean;
  ended_at: string | null;
  ended_by: string | null;
  deposit_count: number;
}

// Check if a machine has an active session
export async function checkMachineAvailability(machineName: string): Promise<{
  available: boolean;
  activeSession?: ActiveSession;
  error?: string;
}> {
  try {
    // First, cleanup any timed-out sessions
    await supabase.rpc('cleanup_inactive_sessions');

    // Check for active session on this machine using maybeSingle to avoid errors
    const { data, error } = await supabase
      .from('active_sessions')
      .select('*')
      .eq('machine_name', machineName.toUpperCase())
      .eq('is_active', true)
      .maybeSingle();

    if (error) {
      console.error('Error checking machine availability:', error);
      return { available: false, error: error.message };
    }

    if (data) {
      return { 
        available: false, 
        activeSession: data as ActiveSession 
      };
    }

    return { available: true };
  } catch (err) {
    console.error('Error checking machine availability:', err);
    return { available: false, error: 'Failed to check machine availability' };
  }
}

// Acquire a session lock for a machine
export async function acquireSessionLock(
  machineName: string,
  userId: string,
  userEmail: string,
  userName: string | null,
  sessionId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    // Cleanup timed-out sessions first
    await supabase.rpc('cleanup_inactive_sessions');

    const { error } = await supabase
      .from('active_sessions')
      .insert({
        machine_name: machineName.toUpperCase(),
        user_id: userId,
        user_email: userEmail,
        user_name: userName,
        session_id: sessionId,
        is_active: true,
        deposit_count: 0,
      });

    if (error) {
      // Unique constraint violation means machine is already in use
      if (error.code === '23505') {
        return { success: false, error: 'Machine is currently in use by another user' };
      }
      console.error('Error acquiring session lock:', error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err) {
    console.error('Error acquiring session lock:', err);
    return { success: false, error: 'Failed to acquire session lock' };
  }
}

// Release a session lock (end session normally)
export async function releaseSessionLock(
  sessionId: string,
  endedBy: 'user' | 'admin' | 'timeout' = 'user'
): Promise<{ success: boolean; error?: string }> {
  try {
    // Only update if session is still active to avoid race conditions
    const { data, error } = await supabase
      .from('active_sessions')
      .update({
        is_active: false,
        ended_at: new Date().toISOString(),
        ended_by: endedBy,
      })
      .eq('session_id', sessionId)
      .eq('is_active', true)
      .select();

    if (error) {
      console.error('Error releasing session lock:', error);
      return { success: false, error: error.message };
    }

    // Log if session was already released
    if (!data || data.length === 0) {
      console.log('Session was already released or not found:', sessionId);
    }

    return { success: true };
  } catch (err) {
    console.error('Error releasing session lock:', err);
    return { success: false, error: 'Failed to release session lock' };
  }
}

// Update session activity (heartbeat)
export async function updateSessionActivity(
  sessionId: string,
  depositCount?: number
): Promise<{ success: boolean; error?: string }> {
  try {
    const updateData: Record<string, unknown> = {
      last_activity_at: new Date().toISOString(),
    };

    if (depositCount !== undefined) {
      updateData.deposit_count = depositCount;
    }

    const { error } = await supabase
      .from('active_sessions')
      .update(updateData)
      .eq('session_id', sessionId);

    if (error) {
      console.error('Error updating session activity:', error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err) {
    console.error('Error updating session activity:', err);
    return { success: false, error: 'Failed to update session activity' };
  }
}

// Fetch all active sessions (for admin)
export async function fetchActiveSessions(): Promise<ActiveSession[]> {
  try {
    // Cleanup timed-out sessions first
    await supabase.rpc('cleanup_inactive_sessions');

    const { data, error } = await supabase
      .from('active_sessions')
      .select('*')
      .eq('is_active', true)
      .order('started_at', { ascending: false });

    if (error) {
      console.error('Error fetching active sessions:', error);
      return [];
    }

    return (data || []) as ActiveSession[];
  } catch (err) {
    console.error('Error fetching active sessions:', err);
    return [];
  }
}

// Force stop a session (admin only)
export async function forceStopSession(
  sessionId: string
): Promise<{ success: boolean; error?: string }> {
  return releaseSessionLock(sessionId, 'admin');
}

// Subscribe to active sessions changes
export function subscribeToActiveSessions(
  callback: (sessions: ActiveSession[]) => void
) {
  const channel = supabase
    .channel('active-sessions-changes')
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'active_sessions',
      },
      async () => {
        // Refetch all active sessions on any change
        const sessions = await fetchActiveSessions();
        callback(sessions);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

// Check if current user's session was force-stopped
export async function checkSessionStatus(
  sessionId: string
): Promise<{ active: boolean; endedBy?: string }> {
  try {
    const { data, error } = await supabase
      .from('active_sessions')
      .select('is_active, ended_by')
      .eq('session_id', sessionId)
      .maybeSingle();

    if (error) {
      console.error('Error checking session status:', error);
      return { active: false };
    }

    // If no data found, session doesn't exist (treat as inactive)
    if (!data) {
      return { active: false };
    }

    return {
      active: data.is_active ?? false,
      endedBy: data.ended_by ?? undefined,
    };
  } catch {
    return { active: false };
  }
}
