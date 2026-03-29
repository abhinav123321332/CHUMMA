import { create } from 'zustand';

export type MachineStatus = 'available' | 'in_use' | 'offline' | 'error';

export interface DepositSession {
  id: string;
  machineId: string;
  userId: string;
  startTime: string;
  deposits: DepositItem[];
  isActive: boolean;
}

export interface DepositItem {
  id: string;
  material: 'plastic' | 'metal';
  points: number;
  timestamp: string;
}

interface SessionState {
  // Machine state
  machineStatus: MachineStatus;
  machineName: string;
  
  // Session state
  currentSession: DepositSession | null;
  depositCount: number;
  maxDeposits: number;
  
  // MQTT state
  isConnected: boolean;
  connectionError: string | null;
  
  // Image processing state
  processingImage: string | null;
  isProcessing: boolean;
  
  // Actions
  setMachineStatus: (status: MachineStatus) => void;
  setMachineName: (name: string) => void;
  startSession: (session: DepositSession) => void;
  addDeposit: (deposit: DepositItem) => void;
  endSession: () => void;
  setMqttConnection: (connected: boolean, error?: string | null) => void;
  resetSession: () => void;
  clearDeposits: () => void;
  setProcessingImage: (imageUrl: string | null) => void;
  setIsProcessing: (isProcessing: boolean) => void;
}

export const useSessionStore = create<SessionState>((set, get) => ({
  // Initial state
  machineStatus: 'available',
  machineName: '',
  currentSession: null,
  depositCount: 0,
  maxDeposits: 5,
  isConnected: false,
  connectionError: null,
  processingImage: null,
  isProcessing: false,

  setMachineStatus: (machineStatus) => set({ machineStatus }),
  
  setMachineName: (machineName) => set({ machineName }),

  startSession: (session) =>
    set({
      currentSession: session,
      depositCount: 0,
      machineStatus: 'in_use',
    }),

  addDeposit: (deposit) =>
    set((state) => {
      if (!state.currentSession) return state;
      const newCount = state.depositCount + 1;
      return {
        currentSession: {
          ...state.currentSession,
          deposits: [...state.currentSession.deposits, deposit],
        },
        depositCount: newCount,
      };
    }),

  endSession: () =>
    set({
      currentSession: null,
      depositCount: 0,
      machineStatus: 'available',
    }),

  setMqttConnection: (isConnected, connectionError = null) =>
    set({ isConnected, connectionError }),

  resetSession: () =>
    set({
      machineStatus: 'available',
      machineName: '',
      currentSession: null,
      depositCount: 0,
      isConnected: false,
      connectionError: null,
      processingImage: null,
      isProcessing: false,
    }),

  clearDeposits: () =>
    set((state) => {
      if (!state.currentSession) return state;
      return {
        currentSession: {
          ...state.currentSession,
          deposits: [],
        },
      };
    }),

  setProcessingImage: (processingImage) => set({ processingImage }),
  
  setIsProcessing: (isProcessing) => set({ isProcessing }),
}));
