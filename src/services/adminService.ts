import { supabase } from "@/integrations/supabase/client";
import type { Profile, UserWithRole } from "./authService";

export interface AdminUser extends Profile {
  role: 'admin' | 'user';
  is_blocked: boolean;
}

// Fetch all users with their roles (admin only)
export async function fetchAllUsers(): Promise<AdminUser[]> {
  // Fetch all profiles
  const { data: profiles, error: profilesError } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false });

  if (profilesError) {
    console.error('Error fetching profiles:', profilesError);
    return [];
  }

  // Fetch all user roles
  const { data: roles, error: rolesError } = await supabase
    .from('user_roles')
    .select('user_id, role');

  if (rolesError) {
    console.error('Error fetching roles:', rolesError);
  }

  // Map roles to users
  const roleMap = new Map(roles?.map(r => [r.user_id, r.role]) || []);

  return profiles.map(profile => ({
    ...profile,
    role: (roleMap.get(profile.id) || 'user') as 'admin' | 'user',
    is_blocked: false, // We'll add this field to the database later if needed
  }));
}

// Update user points (admin only)
export async function updateUserPoints(
  userId: string, 
  points: number
): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase
    .from('profiles')
    .update({ total_points: points })
    .eq('id', userId);

  if (error) {
    console.error('Error updating points:', error);
    return { success: false, error: error.message };
  }

  return { success: true };
}

// Update user deposits (admin only)
export async function updateUserDeposits(
  userId: string,
  plasticDeposits: number,
  metalDeposits: number
): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase
    .from('profiles')
    .update({ 
      plastic_deposits: plasticDeposits, 
      metal_deposits: metalDeposits 
    })
    .eq('id', userId);

  if (error) {
    console.error('Error updating deposits:', error);
    return { success: false, error: error.message };
  }

  return { success: true };
}

// Get admin dashboard stats
export async function fetchAdminStats(): Promise<{
  totalUsers: number;
  totalDeposits: number;
  totalPoints: number;
  todayDeposits: number;
}> {
  const { data: profiles } = await supabase
    .from('profiles')
    .select('total_points, plastic_deposits, metal_deposits');

  const totalUsers = profiles?.length || 0;
  const totalDeposits = profiles?.reduce(
    (sum, p) => sum + (p.plastic_deposits || 0) + (p.metal_deposits || 0), 
    0
  ) || 0;
  const totalPoints = profiles?.reduce(
    (sum, p) => sum + (p.total_points || 0), 
    0
  ) || 0;

  // For now, we estimate today's deposits as 0 (would need deposit history table)
  const todayDeposits = 0;

  return {
    totalUsers,
    totalDeposits,
    totalPoints,
    todayDeposits,
  };
}

// Change user role (admin only)
export async function updateUserRole(
  userId: string,
  role: 'admin' | 'user'
): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase
    .from('user_roles')
    .update({ role })
    .eq('user_id', userId);

  if (error) {
    console.error('Error updating role:', error);
    return { success: false, error: error.message };
  }

  return { success: true };
}
