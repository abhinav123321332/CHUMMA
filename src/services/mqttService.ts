import mqtt, { MqttClient, IClientOptions } from 'mqtt';

export interface MqttConfig {
  brokerUrl: string;
  backupBrokerUrl?: string;
  username?: string;
  password?: string;
  clientId?: string;
  topicPrefix?: string;
  keepAliveSeconds?: number;
  reconnectIntervalMs?: number;
  maxReconnectAttempts?: number;
  qosLevel?: 0 | 1 | 2;
}

export interface DepositMessage {
  type: 'deposit';
  material: 'plastic' | 'metal';
  points: number;
  timestamp: string;
  confidence?: number;
}

export interface SessionMessage {
  type: 'session_start' | 'session_end' | 'machine_status';
  sessionId?: string;
  status?: 'available' | 'in_use' | 'offline' | 'error';
  message?: string;
}

// Raw ESP32 message format (before normalization)
export interface Esp32RawMessage {
  label: 'plastic' | 'metal';
  confidence: number;
  metal_prob?: number;
  plastic_prob?: number;
}

export type MqttMessage = DepositMessage | SessionMessage;

export interface PublishOptions {
  qos?: 0 | 1 | 2;
  retain?: boolean;
}

interface QueuedMessage {
  topic: string;
  payload: object;
  timestamp: number;
  retries: number;
  options?: PublishOptions;
}

type ConnectionEventType = 'connect' | 'disconnect' | 'reconnect' | 'error' | 'failover';

interface ConnectionEventHandler {
  (event: ConnectionEventType, details?: { broker?: string; error?: string; attempt?: number }): void;
}

class MqttService {
  private client: MqttClient | null = null;
  private isConnected = false;
  private reconnectAttempts = 0;
  private config: MqttConfig | null = null;
  // Support multiple handlers per topic to prevent overwrites
  private messageHandlers: Map<string, Set<(message: MqttMessage) => void>> = new Map();
  // Used to filter out retained replays that arrive immediately after subscribing
  private subscriptionTimes: Map<string, number> = new Map();
  private messageQueue: QueuedMessage[] = [];
  private isUsingBackup = false;
  private connectionEventHandlers: Set<ConnectionEventHandler> = new Set();
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;
  private lastHeartbeat: number = 0;
  
  // Default configuration
  private static readonly DEFAULTS = {
    keepAliveSeconds: 60,
    reconnectIntervalMs: 5000,
    maxReconnectAttempts: 10,
    qosLevel: 1 as const,
    messageQueueMaxSize: 100,
    heartbeatIntervalMs: 30000,
  };

  connect(config: MqttConfig): Promise<void> {
    return new Promise((resolve, reject) => {
      this.config = config;
      const brokerUrl = this.isUsingBackup && config.backupBrokerUrl 
        ? config.backupBrokerUrl 
        : config.brokerUrl;
      
      const clientId = config.clientId || 
        `greenark_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
      
      const options: IClientOptions = {
        clientId,
        username: config.username,
        password: config.password,
        clean: true,
        reconnectPeriod: config.reconnectIntervalMs || MqttService.DEFAULTS.reconnectIntervalMs,
        connectTimeout: 15000,
        keepalive: config.keepAliveSeconds || MqttService.DEFAULTS.keepAliveSeconds,
        protocolVersion: 5,
        properties: {
          sessionExpiryInterval: 300,
        },
      };

      console.log('[MQTT] Connecting to broker:', brokerUrl);
      this.emitConnectionEvent('connect', { broker: brokerUrl });
      
      this.client = mqtt.connect(brokerUrl, options);

      this.client.on('connect', () => {
        console.log('[MQTT] Connected successfully to:', brokerUrl);
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.startHeartbeat();
        this.processMessageQueue();
        resolve();
      });

      this.client.on('error', (error) => {
        console.error('[MQTT] Connection error:', error);
        this.isConnected = false;
        this.emitConnectionEvent('error', { broker: brokerUrl, error: error.message });
        
        // Attempt failover if primary broker fails
        if (!this.isUsingBackup && config.backupBrokerUrl) {
          this.attemptFailover();
        } else {
          reject(error);
        }
      });

      this.client.on('close', () => {
        console.log('[MQTT] Connection closed');
        this.isConnected = false;
        this.stopHeartbeat();
        this.emitConnectionEvent('disconnect', { broker: brokerUrl });
      });

      this.client.on('reconnect', () => {
        this.reconnectAttempts++;
        const maxAttempts = config.maxReconnectAttempts || MqttService.DEFAULTS.maxReconnectAttempts;
        
        console.log(`[MQTT] Reconnecting... attempt ${this.reconnectAttempts}/${maxAttempts}`);
        this.emitConnectionEvent('reconnect', { 
          broker: brokerUrl, 
          attempt: this.reconnectAttempts 
        });
        
        if (this.reconnectAttempts >= maxAttempts) {
          console.error('[MQTT] Max reconnect attempts reached');
          
          // Try failover to backup broker
          if (!this.isUsingBackup && config.backupBrokerUrl) {
            this.attemptFailover();
          } else {
            this.client?.end();
          }
        }
      });

      this.client.on('message', (topic, payload, packet) => {
        try {
          const isRetained = Boolean(packet?.retain);
          const subscribedAt = this.subscriptionTimes.get(topic);
          const isLikelyRetainedReplay =
            isRetained && typeof subscribedAt === 'number' && Date.now() - subscribedAt < 1500;

          // Prevent phantom deposits/session/status events caused by retained replays
          if (isLikelyRetainedReplay && (topic.endsWith('/deposits') || topic.endsWith('/session') || topic.endsWith('/status'))) {
            console.log('[MQTT] Ignoring retained replay:', { topic });
            return;
          }

          const payloadText = payload.toString();
          let rawMessage: unknown = payloadText;

          // Try JSON parse when payload looks like JSON
          if (
            (payloadText.startsWith('{') && payloadText.endsWith('}')) ||
            (payloadText.startsWith('[') && payloadText.endsWith(']'))
          ) {
            try {
              rawMessage = JSON.parse(payloadText);
            } catch {
              // Keep as text; some topics may publish plain strings like "error"
              rawMessage = payloadText;
            }
          }

          let message: MqttMessage | null = null;

          if (typeof rawMessage === 'object' && rawMessage !== null) {
            const obj = rawMessage as Record<string, unknown>;

            // Normalize ESP32 raw deposit message (has 'label' but no 'type')
            if (obj.label && !obj.type) {
              const labelValue = String(obj.label).toLowerCase().trim();

              let material: 'plastic' | 'metal' | null = null;
              if (labelValue === 'metal' || labelValue === '1') material = 'metal';
              if (labelValue === 'plastic' || labelValue === '0') material = 'plastic';

              // Fallback: infer from probabilities if label is unexpected
              // BUT only if there's a clear winner (not tied)
              if (!material) {
                const metalProb = typeof obj.metal_prob === 'number' ? obj.metal_prob : -1;
                const plasticProb = typeof obj.plastic_prob === 'number' ? obj.plastic_prob : -1;
                
                if (metalProb >= 0 && plasticProb >= 0) {
                  // Only assign if there's a clear difference (not tied)
                  if (metalProb > plasticProb) {
                    material = 'metal';
                  } else if (plasticProb > metalProb) {
                    material = 'plastic';
                  }
                  // If tied, material stays null and we skip this deposit
                } else if (metalProb >= 0) {
                  material = 'metal';
                } else if (plasticProb >= 0) {
                  material = 'plastic';
                }
              }

              if (!material) {
                console.log('[MQTT] Ignoring deposit with unknown/tied material:', obj);
                return;
              }

              if (material) {
                const points = material === 'metal' ? 5 : 3;

                const confidence =
                  material === 'metal'
                    ? (typeof obj.metal_prob === 'number' ? obj.metal_prob : undefined)
                    : (typeof obj.plastic_prob === 'number' ? obj.plastic_prob : undefined);

                message = {
                  type: 'deposit',
                  material,
                  points,
                  timestamp: typeof obj.timestamp === 'string' ? obj.timestamp : new Date().toISOString(),
                  confidence: confidence ?? (typeof obj.confidence === 'number' ? obj.confidence : undefined),
                } satisfies DepositMessage;

                console.log('[MQTT] Converted ESP32 deposit:', {
                  material: message.material,
                  points: message.points,
                  confidence: message.confidence,
                  timestamp: message.timestamp,
                  rawLabel: obj.label,
                });
              }
            }

            // Normalize messages that use `event` instead of `type`
            if (!message && obj.event && !obj.type) {
              const eventValue = String(obj.event).toLowerCase().trim();
              if (eventValue === 'session_end' || eventValue === 'session_start' || eventValue === 'machine_status') {
                message = { ...(obj as any), type: eventValue } as MqttMessage;
              }
            }

            if (!message) {
              // Only forward messages that already match our normalized schema
              if (typeof obj.type === 'string') {
                message = obj as unknown as MqttMessage;
              } else {
                return;
              }
            }
          } else {
            // Non-JSON payloads (common for status topics)
            if (topic.endsWith('/status')) {
              const text = String(rawMessage).toLowerCase().trim();
              const knownStatuses = ['available', 'in_use', 'offline', 'error'] as const;
              
              // Debug logging for status messages
              console.log('[MQTT] Status message debug:', { 
                payloadText: text, 
                isRetained, 
                topic 
              });
              
              const status = (knownStatuses as readonly string[]).includes(text) 
                ? (text as typeof knownStatuses[number]) 
                : 'available'; // Default to 'available' instead of undefined
              
              // Don't process "error" status from retained messages
              if (isRetained && status === 'error') {
                console.log('[MQTT] Ignoring retained error status');
                return;
              }
              
              message = {
                type: 'machine_status',
                status,
                message: (knownStatuses as readonly string[]).includes(text) ? undefined : String(rawMessage),
              } as SessionMessage;
            } else {
              // Unknown non-JSON message; ignore
              return;
            }
          }

          console.log('[MQTT] Message received:', topic, message);

          // Check for wildcard subscriptions - call ALL handlers for matching topics
          for (const [subscribedTopic, handlers] of this.messageHandlers.entries()) {
            if (this.topicMatches(subscribedTopic, topic)) {
              handlers.forEach(handler => {
                try {
                  handler(message);
                } catch (handlerError) {
                  console.error('[MQTT] Error in message handler:', handlerError);
                }
              });
            }
          }
        } catch (error) {
          console.error('[MQTT] Failed to process message:', error);
        }
      });

      this.client.on('offline', () => {
        console.log('[MQTT] Client went offline');
        this.isConnected = false;
      });

      // Timeout for initial connection
      setTimeout(() => {
        if (!this.isConnected) {
          if (!this.isUsingBackup && config.backupBrokerUrl) {
            this.attemptFailover();
          } else {
            reject(new Error('Connection timeout'));
          }
        }
      }, 20000);
    });
  }

  private attemptFailover(): void {
    if (!this.config?.backupBrokerUrl || this.isUsingBackup) {
      console.log('[MQTT] No backup broker available for failover');
      return;
    }

    console.log('[MQTT] Attempting failover to backup broker');
    this.emitConnectionEvent('failover', { broker: this.config.backupBrokerUrl });
    
    this.disconnect();
    this.isUsingBackup = true;
    this.reconnectAttempts = 0;
    
    // Reconnect with backup broker
    this.connect(this.config).catch((error) => {
      console.error('[MQTT] Failover failed:', error);
    });
  }

  private topicMatches(pattern: string, topic: string): boolean {
    if (pattern === topic) return true;
    
    const patternParts = pattern.split('/');
    const topicParts = topic.split('/');
    
    for (let i = 0; i < patternParts.length; i++) {
      if (patternParts[i] === '#') return true;
      if (patternParts[i] === '+') continue;
      if (patternParts[i] !== topicParts[i]) return false;
    }
    
    return patternParts.length === topicParts.length;
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.lastHeartbeat = Date.now();
    
    this.heartbeatInterval = setInterval(() => {
      if (this.isConnected && this.client) {
        this.lastHeartbeat = Date.now();
        // MQTT.js handles keepalive internally, but we track for monitoring
        console.log('[MQTT] Heartbeat - connection active');
      }
    }, MqttService.DEFAULTS.heartbeatIntervalMs);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  subscribe(topic: string, handler: (message: MqttMessage) => void): void {
    if (!this.client || !this.isConnected) {
      console.error('[MQTT] Cannot subscribe - not connected');
      return;
    }

    const existingHandlers = this.messageHandlers.get(topic);
    
    if (existingHandlers) {
      // Topic already subscribed, just add the new handler
      existingHandlers.add(handler);
      console.log('[MQTT] Added handler to existing subscription:', topic, `(${existingHandlers.size} handlers)`);
      return;
    }

    // New topic - subscribe and create handler set
    const qos = this.config?.qosLevel ?? MqttService.DEFAULTS.qosLevel;
    
    this.client.subscribe(topic, { qos }, (err) => {
      if (err) {
        console.error('[MQTT] Subscribe error:', err);
      } else {
        console.log('[MQTT] Subscribed to:', topic);
        this.subscriptionTimes.set(topic, Date.now());
        const handlers = new Set<(message: MqttMessage) => void>();
        handlers.add(handler);
        this.messageHandlers.set(topic, handlers);
      }
    });
  }

  unsubscribe(topic: string, handler?: (message: MqttMessage) => void): void {
    if (!this.client) return;
    
    const handlers = this.messageHandlers.get(topic);
    
    if (!handlers) {
      console.log('[MQTT] No handlers for topic:', topic);
      return;
    }

    if (handler) {
      // Remove specific handler
      handlers.delete(handler);
      console.log('[MQTT] Removed handler from:', topic, `(${handlers.size} handlers remaining)`);
      
      // Only unsubscribe from broker if no handlers left
      if (handlers.size === 0) {
        this.client.unsubscribe(topic);
        this.messageHandlers.delete(topic);
        this.subscriptionTimes.delete(topic);
        console.log('[MQTT] Unsubscribed from:', topic);
      }
    } else {
      // Remove all handlers for this topic
      this.client.unsubscribe(topic);
      this.messageHandlers.delete(topic);
      this.subscriptionTimes.delete(topic);
      console.log('[MQTT] Unsubscribed from:', topic);
    }
  }

  publish(topic: string, message: object, options?: PublishOptions): void {
    const qos = options?.qos ?? this.config?.qosLevel ?? MqttService.DEFAULTS.qosLevel;
    const retain = options?.retain ?? false;
    
    if (!this.client || !this.isConnected) {
      console.log('[MQTT] Queueing message for later delivery:', topic);
      this.queueMessage(topic, message, options);
      return;
    }

    this.client.publish(topic, JSON.stringify(message), { qos, retain }, (error) => {
      if (error) {
        console.error('[MQTT] Publish error:', error);
        this.queueMessage(topic, message, options);
      } else {
        console.log('[MQTT] ✅ Published to:', topic, '(retain:', retain, ', qos:', qos, ')');
      }
    });
  }

  private queueMessage(topic: string, payload: object, options?: PublishOptions): void {
    if (this.messageQueue.length >= MqttService.DEFAULTS.messageQueueMaxSize) {
      // Remove oldest message
      this.messageQueue.shift();
    }
    
    this.messageQueue.push({
      topic,
      payload,
      timestamp: Date.now(),
      retries: 0,
      options,
    });
    
    console.log('[MQTT] Message queued. Queue size:', this.messageQueue.length);
  }

  private processMessageQueue(): void {
    if (this.messageQueue.length === 0) return;
    
    console.log('[MQTT] Processing message queue:', this.messageQueue.length, 'messages');
    
    const maxAge = 5 * 60 * 1000; // 5 minutes
    const now = Date.now();
    
    // Filter out expired messages
    this.messageQueue = this.messageQueue.filter(
      (msg) => now - msg.timestamp < maxAge
    );
    
    // Process remaining messages
    while (this.messageQueue.length > 0 && this.isConnected) {
      const msg = this.messageQueue.shift();
      if (msg) {
        this.publish(msg.topic, msg.payload, msg.options);
      }
    }
  }

  disconnect(): void {
    this.stopHeartbeat();
    
    if (this.client) {
      this.messageHandlers.clear();
      this.subscriptionTimes.clear();
      this.client.end();
      this.client = null;
      this.isConnected = false;
      this.isUsingBackup = false;
      console.log('[MQTT] Disconnected');
    }
  }

  getConnectionStatus(): boolean {
    return this.isConnected;
  }

  isUsingBackupBroker(): boolean {
    return this.isUsingBackup;
  }

  getCurrentBroker(): string | null {
    if (!this.config) return null;
    return this.isUsingBackup && this.config.backupBrokerUrl 
      ? this.config.backupBrokerUrl 
      : this.config.brokerUrl;
  }

  getQueueSize(): number {
    return this.messageQueue.length;
  }

  getReconnectAttempts(): number {
    return this.reconnectAttempts;
  }

  getLastHeartbeat(): number {
    return this.lastHeartbeat;
  }

  onConnectionEvent(handler: ConnectionEventHandler): () => void {
    this.connectionEventHandlers.add(handler);
    return () => this.connectionEventHandlers.delete(handler);
  }

  private emitConnectionEvent(
    event: ConnectionEventType, 
    details?: { broker?: string; error?: string; attempt?: number }
  ): void {
    this.connectionEventHandlers.forEach((handler) => {
      try {
        handler(event, details);
      } catch (error) {
        console.error('[MQTT] Error in connection event handler:', error);
      }
    });
  }

  // Force reconnect (useful for testing failover)
  forceReconnect(): void {
    if (this.config) {
      this.disconnect();
      this.connect(this.config);
    }
  }

  // Switch to backup broker manually
  switchToBackup(): void {
    if (!this.config?.backupBrokerUrl) {
      console.warn('[MQTT] No backup broker configured');
      return;
    }
    this.isUsingBackup = true;
    this.forceReconnect();
  }

  // Switch back to primary broker
  switchToPrimary(): void {
    this.isUsingBackup = false;
    this.forceReconnect();
  }
}

export const mqttService = new MqttService();
