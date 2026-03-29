import { create } from 'zustand';
import { supabase } from '@/integrations/supabase/client';
import { fetchUserWithRole, type UserWithRole } from '@/services/authService';

export type UserRole = 'user' | 'admin';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  totalPoints: number;
  plasticDeposits: number;
  metalDeposits: number;
  createdAt: string;
}

interface UserState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  
  // Actions
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  updatePoints: (points: number) => void;
  incrementDeposit: (material: 'plastic' | 'metal', points: number) => void;
  logout: () => void;
  initializeAuth: () => void;
  loadUserFromSupabase: (userId: string) => Promise<void>;
}

function mapProfileToUser(profile: UserWithRole): User {
  return {
    id: profile.id,
    email: profile.email,
    name: profile.name || profile.email.split('@')[0],
    role: profile.role,
    totalPoints: profile.total_points,
    plasticDeposits: profile.plastic_deposits,
    metalDeposits: profile.metal_deposits,
    createdAt: profile.created_at,
  };
}

export const useUserStore = create<UserState>()((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,

  setUser: (user) =>
    set({
      user,
      isAuthenticated: !!user,
      isLoading: false,
    }),

  setLoading: (isLoading) => set({ isLoading }),

  updatePoints: (points) =>
    set((state) => ({
      user: state.user
        ? { ...state.user, totalPoints: state.user.totalPoints + points }
        : null,
    })),

  incrementDeposit: (material, points) =>
    set((state) => {
      if (!state.user) return state;
      return {
        user: {
          ...state.user,
          totalPoints: state.user.totalPoints + points,
          plasticDeposits:
            material === 'plastic'
              ? state.user.plasticDeposits + 1
              : state.user.plasticDeposits,
          metalDeposits:
            material === 'metal'
              ? state.user.metalDeposits + 1
              : state.user.metalDeposits,
        },
      };
    }),

  logout: async () => {
    await supabase.auth.signOut();
    set({
      user: null,
      isAuthenticated: false,
      isLoading: false,
    });
  },

  loadUserFromSupabase: async (userId: string) => {
    const profile = await fetchUserWithRole(userId);
    if (profile) {
      set({
        user: mapProfileToUser(profile),
        isAuthenticated: true,
        isLoading: false,
      });
    } else {
      set({ isLoading: false });
    }
  },

  initializeAuth: () => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (session?.user) {
          // Defer Supabase profile fetch to avoid deadlock
          setTimeout(() => {
            get().loadUserFromSupabase(session.user.id);
          }, 0);
        } else {
          set({
            user: null,
            isAuthenticated: false,
            isLoading: false,
          });
        }
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        get().loadUserFromSupabase(session.user.id);
      } else {
        set({ isLoading: false });
      }
    });

    return () => subscription.unsubscribe();
  },
}));
