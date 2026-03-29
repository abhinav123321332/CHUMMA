import { supabase } from '@/integrations/supabase/client';
import { POINTS_CONFIG } from '@/utils/points';

export interface DepositResult {
  success: boolean;
  points: number;
  error?: string;
}

export interface Deposit {
  id: string;
  user_id: string;
  material: 'plastic' | 'metal';
  points: number;
  session_id: string | null;
  machine_name: string | null;
  created_at: string;
}

/**
 * Record a deposit and update user's profile with points
 * Also inserts into deposits table for history tracking
 */
export async function recordDeposit(
  userId: string,
  material: 'plastic' | 'metal',
  sessionId?: string,
  machineName?: string
): Promise<DepositResult> {
  const points = POINTS_CONFIG[material];
  
  try {
    // Get current profile
    const { data: profile, error: fetchError } = await supabase
      .from('profiles')
      .select('total_points, plastic_deposits, metal_deposits')
      .eq('id', userId)
      .single();
    
    if (fetchError) {
      console.error('[depositService] Error fetching profile:', fetchError);
      return { success: false, points: 0, error: fetchError.message };
    }

    // Calculate new values
    const newTotalPoints = (profile?.total_points || 0) + points;
    const newPlasticDeposits = (profile?.plastic_deposits || 0) + (material === 'plastic' ? 1 : 0);
    const newMetalDeposits = (profile?.metal_deposits || 0) + (material === 'metal' ? 1 : 0);

    // Update profile with new values
    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        total_points: newTotalPoints,
        plastic_deposits: newPlasticDeposits,
        metal_deposits: newMetalDeposits,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId);

    if (updateError) {
      console.error('[depositService] Error updating profile:', updateError);
      return { success: false, points: 0, error: updateError.message };
    }

    // Insert into deposits table for history tracking
    const { error: insertError } = await supabase
      .from('deposits')
      .insert({
        user_id: userId,
        material,
        points,
        session_id: sessionId || null,
        machine_name: machineName || null,
      });

    if (insertError) {
      console.error('[depositService] Error inserting deposit record:', insertError);
      // Don't fail the whole operation, profile was already updated
    }

    console.log(`[depositService] Recorded ${material} deposit for user ${userId}: +${points} points`);
    return { success: true, points };
  } catch (error) {
    console.error('[depositService] Unexpected error:', error);
    return { 
      success: false, 
      points: 0, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    };
  }
}

/**
 * Fetch user's deposit history
 */
export async function fetchUserDeposits(userId: string, limit = 100): Promise<Deposit[]> {
  const { data, error } = await supabase
    .from('deposits')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('[depositService] Error fetching user deposits:', error);
    return [];
  }

  return data as Deposit[];
}

/**
 * Clear all deposits for a user (history only, not points)
 */
export async function clearUserDeposits(userId: string): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase
    .from('deposits')
    .delete()
    .eq('user_id', userId);

  if (error) {
    console.error('[depositService] Error clearing user deposits:', error);
    return { success: false, error: error.message };
  }

  console.log(`[depositService] Cleared deposit history for user ${userId}`);
  return { success: true };
}

/**
 * Fetch leaderboard data from profiles ordered by total_points
 * This is a global leaderboard accessible to all authenticated users
 */
export async function fetchLeaderboard(limit: number = 50) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, name, email, total_points, plastic_deposits, metal_deposits')
    .order('total_points', { ascending: false })
    .order('created_at', { ascending: true }) // Tie-breaker: earlier user gets higher rank
    .limit(limit);

  if (error) {
    console.error('[depositService] Error fetching leaderboard:', error);
    return [];
  }

  return data.map((profile, index) => ({
    id: profile.id,
    name: profile.name || profile.email?.split('@')[0] || 'Anonymous',
    points: profile.total_points,
    plasticDeposits: profile.plastic_deposits,
    metalDeposits: profile.metal_deposits,
    rank: index + 1,
  }));
}

/**
 * Fetch the current user's rank from the leaderboard
 */
export async function fetchUserRank(userId: string): Promise<number | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, total_points')
    .order('total_points', { ascending: false });

  if (error) {
    console.error('[depositService] Error fetching user rank:', error);
    return null;
  }

  const userIndex = data.findIndex(profile => profile.id === userId);
  return userIndex >= 0 ? userIndex + 1 : null;
}
