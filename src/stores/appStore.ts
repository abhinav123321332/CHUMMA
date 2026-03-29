import { create } from 'zustand';

interface AppState {
  // UI state
  isMobileMenuOpen: boolean;
  isLoading: boolean;
  
  // Toast/notification state
  notification: {
    type: 'success' | 'error' | 'warning' | 'info';
    message: string;
    title?: string;
  } | null;
  
  // Actions
  setMobileMenuOpen: (open: boolean) => void;
  toggleMobileMenu: () => void;
  setLoading: (loading: boolean) => void;
  showNotification: (notification: AppState['notification']) => void;
  clearNotification: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  isMobileMenuOpen: false,
  isLoading: false,
  notification: null,

  setMobileMenuOpen: (isMobileMenuOpen) => set({ isMobileMenuOpen }),
  
  toggleMobileMenu: () =>
    set((state) => ({ isMobileMenuOpen: !state.isMobileMenuOpen })),

  setLoading: (isLoading) => set({ isLoading }),

  showNotification: (notification) => set({ notification }),
  
  clearNotification: () => set({ notification: null }),
}));
