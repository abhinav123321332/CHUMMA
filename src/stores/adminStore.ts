import { create } from 'zustand';

export interface MqttConnectionStatus {
  isConnected: boolean;
  isUsingBackup: boolean;
  currentBroker: string | null;
  queueSize: number;
  reconnectAttempts: number;
  lastError: string | null;
}

interface AdminState {
  // MQTT Connection status (real-time)
  mqttStatus: MqttConnectionStatus;
  
  // Active sessions
  activeSessions: string[];
  
  // Actions
  setMqttStatus: (status: Partial<MqttConnectionStatus>) => void;
  addActiveSession: (sessionId: string) => void;
  removeActiveSession: (sessionId: string) => void;
}

export const useAdminStore = create<AdminState>((set) => ({
  mqttStatus: {
    isConnected: false,
    isUsingBackup: false,
    currentBroker: null,
    queueSize: 0,
    reconnectAttempts: 0,
    lastError: null,
  },
  activeSessions: [],

  setMqttStatus: (status) =>
    set((state) => ({
      mqttStatus: { ...state.mqttStatus, ...status },
    })),

  addActiveSession: (sessionId) =>
    set((state) => ({
      activeSessions: [...state.activeSessions, sessionId],
    })),

  removeActiveSession: (sessionId) =>
    set((state) => ({
      activeSessions: state.activeSessions.filter((id) => id !== sessionId),
    })),
}));
