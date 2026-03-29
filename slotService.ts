/**
 * Slot Service - API communication for hybrid multi-slot system
 */

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000';

export interface Slot {
  id: string;
  slot_number: number;
  machine_name: string;
  status: 'free' | 'assigned' | 'deposited' | 'processing' | 'completed';
  user_id?: string;
  session_id?: string;
  assigned_at?: string;
  deposited_at?: string;
}

export interface SlotRequestResponse {
  success: boolean;
  slot_number?: number;
  slot_id?: string;
  message?: string;
  timeout_seconds?: number;
  error?: string;
}

export interface DepositConfirmResponse {
  success: boolean;
  message?: string;
  estimated_time?: string;
  error?: string;
}

export interface SlotStatusResponse {
  success: boolean;
  status?: 'pending' | 'processing' | 'completed' | 'failed';
  material?: string;
  confidence?: number;
  points?: number;
  error?: string;
}

export interface AvailableSlotsResponse {
  success: boolean;
  machine_name?: string;
  available_slots?: number[];
  total_slots?: number;
  error?: string;
}

/**
 * Request a slot for deposit
 */
export const requestSlot = async (
  machineName: string,
  userId: string,
  sessionId: string
): Promise<SlotRequestResponse> => {
  try {
    const response = await fetch(`${BACKEND_URL}/api/request-slot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        machine_name: machineName,
        user_id: userId,
        session_id: sessionId,
      }),
    });

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Request slot error:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to request slot' 
    };
  }
};

/**
 * Confirm deposit in assigned slot
 */
export const confirmDeposit = async (slotId: string): Promise<DepositConfirmResponse> => {
  try {
    const response = await fetch(`${BACKEND_URL}/api/confirm-deposit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slot_id: slotId }),
    });

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Confirm deposit error:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to confirm deposit' 
    };
  }
};

/**
 * Check status of a slot
 */
export const checkSlotStatus = async (slotId: string): Promise<SlotStatusResponse> => {
  try {
    const response = await fetch(`${BACKEND_URL}/api/slot-status/${slotId}`);
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Check slot status error:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to check status' 
    };
  }
};

/**
 * Get available slots for a machine
 */
export const getAvailableSlots = async (machineName: string): Promise<AvailableSlotsResponse> => {
  try {
    const response = await fetch(`${BACKEND_URL}/api/available-slots/${machineName}`);
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Get available slots error:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to get slots' 
    };
  }
};

/**
 * Check backend health
 */
export const checkBackendHealth = async () => {
  try {
    const response = await fetch(`${BACKEND_URL}/health`);
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Backend health check error:', error);
    return { backend: 'disconnected', error: error };
  }
};
