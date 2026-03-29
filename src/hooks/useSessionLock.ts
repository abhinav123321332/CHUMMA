import { useEffect, useRef, useCallback } from 'react';
import { useSessionStore } from '@/stores/sessionStore';
import { useUserStore } from '@/stores/userStore';
import {
  updateSessionActivity,
  checkSessionStatus,
  releaseSessionLock,
} from '@/services/sessionLockService';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface UseSessionLockOptions {
  onForceStop?: () => void;
}

export const useSessionLock = ({ onForceStop }: UseSessionLockOptions = {}) => {
  const { currentSession, depositCount } = useSessionStore();
  const { user } = useUserStore();
  const activityIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const checkIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Update activity heartbeat every 15 seconds
  const startActivityHeartbeat = useCallback(() => {
    if (activityIntervalRef.current) {
      clearInterval(activityIntervalRef.current);
    }

    activityIntervalRef.current = setInterval(async () => {
      const session = useSessionStore.getState().currentSession;
      const count = useSessionStore.getState().depositCount;
      
      if (session) {
        await updateSessionActivity(session.id, count);
      }
    }, 15000); // Every 15 seconds
  }, []);

  // Check if session was force-stopped every 5 seconds
  const startForceStopCheck = useCallback(() => {
    if (checkIntervalRef.current) {
      clearInterval(checkIntervalRef.current);
    }

    checkIntervalRef.current = setInterval(async () => {
      const session = useSessionStore.getState().currentSession;
      
      if (session) {
        const status = await checkSessionStatus(session.id);
        
        if (!status.active && status.endedBy === 'admin') {
          // Session was force-stopped by admin
          toast.warning('Session ended by administrator', {
            description: 'Your recycling session was terminated by an admin.',
            duration: 5000,
          });
          onForceStop?.();
        } else if (!status.active && status.endedBy === 'timeout') {
          // Session timed out due to inactivity
          toast.warning('Session timed out', {
            description: 'Your session ended due to 1 minute of inactivity.',
            duration: 5000,
          });
          onForceStop?.();
        }
      }
    }, 5000); // Every 5 seconds
  }, [onForceStop]);

  // Start monitoring when session is active
  useEffect(() => {
    if (currentSession && user?.id) {
      startActivityHeartbeat();
      startForceStopCheck();

      // Also subscribe to realtime changes for immediate notification
      const channel = supabase
        .channel(`session-${currentSession.id}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'active_sessions',
            filter: `session_id=eq.${currentSession.id}`,
          },
          (payload) => {
            const newData = payload.new as { is_active: boolean; ended_by: string | null };
            
            if (!newData.is_active) {
              if (newData.ended_by === 'admin') {
                toast.warning('Session ended by administrator', {
                  description: 'Your recycling session was terminated by an admin.',
                  duration: 5000,
                });
              } else if (newData.ended_by === 'timeout') {
                toast.warning('Session timed out', {
                  description: 'Your session ended due to inactivity.',
                  duration: 5000,
                });
              }
              onForceStop?.();
            }
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
        if (activityIntervalRef.current) {
          clearInterval(activityIntervalRef.current);
        }
        if (checkIntervalRef.current) {
          clearInterval(checkIntervalRef.current);
        }
      };
    }

    return () => {
      if (activityIntervalRef.current) {
        clearInterval(activityIntervalRef.current);
      }
      if (checkIntervalRef.current) {
        clearInterval(checkIntervalRef.current);
      }
    };
  }, [currentSession?.id, user?.id, startActivityHeartbeat, startForceStopCheck, onForceStop]);

  // Update activity on deposit
  useEffect(() => {
    if (currentSession) {
      updateSessionActivity(currentSession.id, depositCount);
    }
  }, [depositCount, currentSession?.id]);

  // Cleanup session lock when component unmounts
  const cleanup = useCallback(async () => {
    const session = useSessionStore.getState().currentSession;
    if (session) {
      await releaseSessionLock(session.id, 'user');
    }
  }, []);

  return { cleanup };
};
