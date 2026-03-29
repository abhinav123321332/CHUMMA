import { useEffect, useCallback, useRef, useState } from 'react';
import { mqttService, MqttConfig, MqttMessage, DepositMessage, SessionMessage } from '@/services/mqttService';
import { fetchMqttConfig, logConnectionEvent } from '@/services/mqttConfigService';
import { recordDeposit } from '@/services/depositService';
import { calculatePoints } from '@/utils/points';
import { useSessionStore, DepositItem } from '@/stores/sessionStore';
import { useUserStore } from '@/stores/userStore';
import { toast } from 'sonner';
import { triggerDepositFeedback, FeedbackSettings } from '@/services/feedbackService';
import { fetchFeedbackSettings } from '@/services/settingsService';

interface UseMqttOptions {
  machineName: string;
  onDeposit?: (deposit: DepositItem) => void;
  onSessionEnd?: () => void;
}

interface MqttStatus {
  isConnected: boolean;
  isConnecting: boolean;
  isUsingBackup: boolean;
  currentBroker: string | null;
  queueSize: number;
  reconnectAttempts: number;
  error: string | null;
}

export const useMqtt = ({ machineName, onDeposit, onSessionEnd }: UseMqttOptions) => {
  const {
    setMqttConnection,
    setMachineStatus,
    startSession,
    addDeposit,
    endSession,
    depositCount,
    maxDeposits,
  } = useSessionStore();
  
  const { user, incrementDeposit } = useUserStore();
  const isConnectingRef = useRef(false);
  
  // Ref to track pending error status (for "confirm error" strategy)
  const pendingErrorTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  // Feedback settings
  const feedbackSettingsRef = useRef<FeedbackSettings>({
    sound_enabled: true,
    haptic_enabled: true,
    sound_volume: 70,
  });
  
  // Load feedback settings on mount
  useEffect(() => {
    fetchFeedbackSettings().then((settings) => {
      feedbackSettingsRef.current = settings;
    });
  }, []);
  
  const [status, setStatus] = useState<MqttStatus>({
    isConnected: false,
    isConnecting: false,
    isUsingBackup: false,
    currentBroker: null,
    queueSize: 0,
    reconnectAttempts: 0,
    error: null,
  });

  // Update status periodically
  useEffect(() => {
    const updateStatus = () => {
      setStatus((prev) => ({
        ...prev,
        isConnected: mqttService.getConnectionStatus(),
        isUsingBackup: mqttService.isUsingBackupBroker(),
        currentBroker: mqttService.getCurrentBroker(),
        queueSize: mqttService.getQueueSize(),
        reconnectAttempts: mqttService.getReconnectAttempts(),
      }));
    };

    const interval = setInterval(updateStatus, 2000);
    return () => clearInterval(interval);
  }, []);

  // Connection event handler
  useEffect(() => {
    const unsubscribe = mqttService.onConnectionEvent((event, details) => {
      console.log('[useMqtt] Connection event:', event, details);
      
      switch (event) {
        case 'connect':
          setStatus((prev) => ({ 
            ...prev, 
            isConnected: true, 
            isConnecting: false,
            error: null,
          }));
          break;
        case 'disconnect':
          setStatus((prev) => ({ ...prev, isConnected: false }));
          break;
        case 'error':
          setStatus((prev) => ({ 
            ...prev, 
            error: details?.error || 'Connection error',
          }));
          break;
        case 'failover':
          toast.warning('Switching to backup broker', {
            description: 'Primary broker unavailable',
          });
          setStatus((prev) => ({ ...prev, isUsingBackup: true }));
          break;
        case 'reconnect':
          setStatus((prev) => ({ 
            ...prev, 
            reconnectAttempts: details?.attempt || prev.reconnectAttempts + 1,
          }));
          break;
      }

      // Log event to database
      if (user?.id) {
        logConnectionEvent(
          event,
          details?.broker || '',
          machineName,
          user.id,
          details?.error,
          { attempt: details?.attempt }
        );
      }
    });

    return unsubscribe;
  }, [machineName, user?.id]);

  const handleMessage = useCallback(async (message: MqttMessage) => {
    console.log('[useMqtt] Handling message:', message);
    
    // Get LIVE session state to avoid stale closure issues
    const liveSession = useSessionStore.getState().currentSession;
    const liveDepositCount = useSessionStore.getState().depositCount;
    const liveMaxDeposits = useSessionStore.getState().maxDeposits;

    if (message.type === 'deposit') {
      const depositMsg = message as DepositMessage;
      
      // VALIDATION: Ensure material is present and valid
      if (!depositMsg.material || !['plastic', 'metal'].includes(depositMsg.material)) {
        console.warn('[useMqtt] Ignoring deposit with invalid/missing material:', depositMsg);
        return;
      }
      
      // Skip retained messages from before current session started
      if (liveSession) {
        const msgTime = new Date(depositMsg.timestamp).getTime();
        const sessionStart = new Date(liveSession.startTime).getTime();
        
        // If message timestamp is before or within 500ms of session start,
        // it's likely a retained message - ignore it
        if (msgTime < sessionStart + 500) {
          console.log('[useMqtt] Ignoring retained/stale message:', {
            messageTime: depositMsg.timestamp,
            sessionStart: liveSession.startTime
          });
          return;
        }
      }
      
      // Auto-calculate points: 3 for plastic, 5 for metal
      const calculatedPoints = calculatePoints(depositMsg.material);
      
      const depositItem: DepositItem = {
        id: crypto.randomUUID?.() || `dep_${Date.now()}`,
        material: depositMsg.material,
        points: calculatedPoints,
        timestamp: depositMsg.timestamp || new Date().toISOString(),
      };

      // Update local state
      addDeposit(depositItem);
      incrementDeposit(depositMsg.material, calculatedPoints);

      // Save to database if user is authenticated
      if (user?.id) {
        const result = await recordDeposit(user.id, depositMsg.material);
        if (!result.success) {
          console.error('[useMqtt] Failed to record deposit:', result.error);
        }
      }

      // Publish MQTT message based on material type
      const prefix = 'greenark';
      const depositNotifyTopic = depositMsg.material === 'metal' 
        ? `${prefix}/${machineName}/metal_deposited`
        : `${prefix}/${machineName}/plastic_deposited`;
      
      const notificationPayload = {
        type: 'deposit_notification',
        material: depositMsg.material,
        points: calculatedPoints,
        userId: user?.id,
        sessionId: liveSession?.id,
        timestamp: new Date().toISOString(),
      };
      
      console.log(`[useMqtt] Publishing deposit notification to ${depositNotifyTopic}:`, notificationPayload);
      console.log(`[useMqtt] MQTT connection status:`, mqttService.getConnectionStatus());
      
      if (mqttService.getConnectionStatus()) {
        // Use retain: true so late-joining subscribers receive the last deposit
        // Use QoS 1 for guaranteed delivery
        mqttService.publish(depositNotifyTopic, notificationPayload, {
          qos: 1,
          retain: true
        });
        console.log(`[useMqtt] ✅ Published deposit notification to ${depositNotifyTopic} with retain:true`);
      } else {
        console.warn(`[useMqtt] MQTT not connected, message queued for ${depositNotifyTopic}`);
      }

      // Trigger sound and haptic feedback
      triggerDepositFeedback(feedbackSettingsRef.current);

      toast.success(
        `${depositMsg.material === 'plastic' ? '🧴' : '🥫'} ${depositMsg.material.charAt(0).toUpperCase() + depositMsg.material.slice(1)} deposited!`,
        { description: `+${calculatedPoints} points earned` }
      );

      onDeposit?.(depositItem);

      if (liveDepositCount + 1 >= liveMaxDeposits) {
        toast.info('Session complete!', { 
          description: 'Maximum deposits reached. Session will end.',
          duration: 5000 
        });
      }
    } else if (message.type === 'session_end') {
      endSession();
      onSessionEnd?.();
      toast.info('Session ended');
    } else if (message.type === 'machine_status') {
      const statusMsg = message as SessionMessage;
      
      console.log('[useMqtt] Processing machine_status:', statusMsg.status, 'liveSession:', !!liveSession);
      
      if (statusMsg.status === 'error') {
        // If we have an active session, use "confirm error" strategy
        if (liveSession) {
          const sessionStart = new Date(liveSession.startTime).getTime();
          const timeSinceStart = Date.now() - sessionStart;
          
          // Ignore error status within first 3 seconds of session (likely stale/retained)
          if (timeSinceStart < 3000) {
            console.log('[useMqtt] Ignoring early error status (session just started)');
            return;
          }
          
          // Start a "confirm error" timer - only set error if no non-error status arrives
          if (pendingErrorTimeoutRef.current) {
            clearTimeout(pendingErrorTimeoutRef.current);
          }
          
          console.log('[useMqtt] Starting error confirmation timer (3s)');
          pendingErrorTimeoutRef.current = setTimeout(() => {
            console.log('[useMqtt] Error confirmed after timeout - setting machine status to error');
            setMachineStatus('error');
            pendingErrorTimeoutRef.current = null;
          }, 3000);
          
          return;
        }
      } else {
        // Non-error status received - cancel any pending error
        if (pendingErrorTimeoutRef.current) {
          console.log('[useMqtt] Cancelling pending error due to non-error status:', statusMsg.status);
          clearTimeout(pendingErrorTimeoutRef.current);
          pendingErrorTimeoutRef.current = null;
        }
      }
      
      if (statusMsg.status) {
        setMachineStatus(statusMsg.status);
      }
    }
  }, [addDeposit, incrementDeposit, endSession, onDeposit, onSessionEnd, setMachineStatus, user?.id]);

  const connect = useCallback(async (providedSessionId?: string, overrideMachineName?: string) => {
    const effectiveMachineName = overrideMachineName || machineName;
    if (isConnectingRef.current || !effectiveMachineName) return;
    
    isConnectingRef.current = true;
    setStatus((prev) => ({ ...prev, isConnecting: true, error: null }));
    
    try {
      // Fetch config from database
      const dbConfig = await fetchMqttConfig();
      
      if (!dbConfig) {
        throw new Error('No MQTT configuration found. Please configure MQTT settings in admin panel.');
      }
      
      if (!dbConfig.is_active) {
        throw new Error('MQTT configuration is disabled. Please enable it in admin panel.');
      }
      
      const config: MqttConfig = {
        brokerUrl: dbConfig.broker_url,
        backupBrokerUrl: dbConfig.backup_broker_url || undefined,
        username: dbConfig.username || undefined,
        password: dbConfig.password_encrypted || undefined,
        topicPrefix: dbConfig.topic_prefix || 'greenark',
        keepAliveSeconds: dbConfig.keep_alive_seconds || 60,
        reconnectIntervalMs: dbConfig.reconnect_interval_ms || 5000,
        maxReconnectAttempts: dbConfig.max_reconnect_attempts || 10,
        qosLevel: (dbConfig.qos_level as 0 | 1 | 2) || 1,
      };

      // Create session BEFORE connecting to ensure filters have context
      const newSession = {
        id: providedSessionId || crypto.randomUUID?.() || `session_${Date.now()}`,
        machineId: effectiveMachineName,
        userId: user?.id || 'anonymous',
        startTime: new Date().toISOString(),
        deposits: [],
        isActive: true,
      };

      // Start session and set status BEFORE subscribing
      startSession(newSession);
      setMachineStatus('in_use');
      
      await mqttService.connect(config);
      setMqttConnection(true);

      // Subscribe to machine-specific topics AFTER session is created
      const prefix = config.topicPrefix;
      const depositTopic = `${prefix}/${effectiveMachineName}/deposits`;
      const sessionTopic = `${prefix}/${effectiveMachineName}/session`;
      const statusTopic = `${prefix}/${effectiveMachineName}/status`;

      // Clear any stale handlers before subscribing fresh
      mqttService.unsubscribe(depositTopic);
      mqttService.unsubscribe(sessionTopic);
      mqttService.unsubscribe(statusTopic);

      mqttService.subscribe(depositTopic, handleMessage);
      mqttService.subscribe(sessionTopic, handleMessage);
      mqttService.subscribe(statusTopic, handleMessage);

      // Notify machine that session started
      mqttService.publish(`${prefix}/${effectiveMachineName}/control`, {
        type: 'session_start',
        sessionId: newSession.id,
        userId: user?.id,
      });

      toast.success('Connected to machine', { description: effectiveMachineName });
    } catch (error) {
      console.error('[useMqtt] Connection failed:', error);
      const errorMessage = error instanceof Error ? error.message : 'Connection failed';
      setMqttConnection(false, errorMessage);
      setStatus((prev) => ({ ...prev, error: errorMessage }));
      // Reset session if connection failed
      endSession();
      toast.error('Failed to connect', { 
        description: errorMessage
      });
    } finally {
      isConnectingRef.current = false;
      setStatus((prev) => ({ ...prev, isConnecting: false }));
    }
  }, [machineName, user, handleMessage, setMqttConnection, startSession, endSession, setMachineStatus]);

  const disconnect = useCallback(() => {
    // Clear any pending error timeout
    if (pendingErrorTimeoutRef.current) {
      clearTimeout(pendingErrorTimeoutRef.current);
      pendingErrorTimeoutRef.current = null;
    }
    
    const currentSession = useSessionStore.getState().currentSession;
    
    if (currentSession) {
      const prefix = 'greenark';
      mqttService.publish(`${prefix}/${machineName}/control`, {
        type: 'session_end',
        sessionId: currentSession.id,
      });
      
      // Clear retained deposit notifications by publishing empty payload with retain:true
      mqttService.publish(`${prefix}/${machineName}/plastic_deposited`, {}, { 
        qos: 1, 
        retain: true 
      });
      mqttService.publish(`${prefix}/${machineName}/metal_deposited`, {}, { 
        qos: 1, 
        retain: true 
      });
      
      console.log('[useMqtt] Cleared retained deposit notifications');
    }

    mqttService.disconnect();
    endSession();
    setMqttConnection(false);
    setStatus((prev) => ({ 
      ...prev, 
      isConnected: false, 
      isUsingBackup: false,
      currentBroker: null,
    }));
  }, [machineName, endSession, setMqttConnection]);

  const endCurrentSession = useCallback(() => {
    disconnect();
    toast.success('Session ended', { 
      description: `Total deposits: ${depositCount}` 
    });
  }, [disconnect, depositCount]);

  const switchToBackup = useCallback(() => {
    mqttService.switchToBackup();
  }, []);

  const switchToPrimary = useCallback(() => {
    mqttService.switchToPrimary();
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pendingErrorTimeoutRef.current) {
        clearTimeout(pendingErrorTimeoutRef.current);
      }
      if (mqttService.getConnectionStatus()) {
        mqttService.disconnect();
      }
    };
  }, []);

  return {
    connect,
    disconnect,
    endCurrentSession,
    switchToBackup,
    switchToPrimary,
    status,
    isConnected: status.isConnected,
  };
};