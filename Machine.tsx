import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Wifi, 
  WifiOff, 
  Loader2, 
  ArrowLeft,
  Play,
  CircleDot,
  AlertTriangle,
  Zap
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import MainLayout from '@/components/layout/MainLayout';
import DepositSessionUI from '@/components/machine/DepositSessionUI';
import DepositMethodSelector from '@/components/machine/DepositMethodSelector';
import { QuickDropMode } from '@/components/machine/QuickDropMode';
import { useSessionStore } from '@/stores/sessionStore';
import { useUserStore } from '@/stores/userStore';
import { useMqtt } from '@/hooks/useMqtt';
import { useSessionLock } from '@/hooks/useSessionLock';
import { fetchDepositMethodSettings, DepositMethodSettings } from '@/services/settingsService';
import { fetchMqttConfig } from '@/services/mqttConfigService';
import { 
  checkMachineAvailability, 
  acquireSessionLock, 
  releaseSessionLock,
  ActiveSession 
} from '@/services/sessionLockService';
import { toast } from 'sonner';

const Machine = () => {
  const navigate = useNavigate();
  const [machineNameInput, setMachineNameInput] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [machineInUse, setMachineInUse] = useState<ActiveSession | null>(null);
  const [depositSettings, setDepositSettings] = useState<DepositMethodSettings>({
    esp32_capture_enabled: true,
    image_upload_enabled: true,
    flask_server_url: "http://localhost:5000",
  });
  const [depositMode, setDepositMode] = useState<'quick-drop' | 'standard'>('quick-drop');
  
  const { user } = useUserStore();
  const {
    machineName,
    setMachineName,
    currentSession,
    isConnected,
    connectionError,
    resetSession,
  } = useSessionStore();

  // Handle force stop from admin or timeout
  const handleForceStop = () => {
    resetSession();
    navigate('/dashboard');
  };

  const { connect, disconnect, endCurrentSession } = useMqtt({
    machineName,
    onSessionEnd: handleForceStop,
  });

  // Session lock monitoring
  useSessionLock({ onForceStop: handleForceStop });

  // Validate machine name format
  const validateMachineName = (name: string): boolean => {
    const trimmed = name.trim();
    const pattern = /^[a-zA-Z0-9_-]+$/;
    return trimmed.length >= 1 && trimmed.length <= 30 && pattern.test(trimmed);
  };

  const handleConnect = async () => {
    if (!machineNameInput.trim()) {
      toast.error('Please enter a machine name');
      return;
    }

    if (!validateMachineName(machineNameInput)) {
      toast.error('Invalid machine name', {
        description: 'Use alphanumeric characters, dashes, or underscores only',
      });
      return;
    }

    if (!user?.id || !user?.email) {
      toast.error('Authentication required', {
        description: 'Please log in to start a session',
      });
      return;
    }

    setIsConnecting(true);
    setMachineInUse(null);

    try {
      // Fetch MQTT config
      const mqttConfig = await fetchMqttConfig();
      
      if (!mqttConfig) {
        toast.error('No MQTT configuration found', {
          description: 'Please contact an administrator',
        });
        setIsConnecting(false);
        return;
      }

      // Validate machine name
      const configuredMachineName = mqttConfig.username?.toUpperCase();
      const enteredMachineName = machineNameInput.trim().toUpperCase();

      if (!configuredMachineName) {
        toast.error('Machine name not configured');
        setIsConnecting(false);
        return;
      }

      if (enteredMachineName !== configuredMachineName) {
        toast.error('Invalid machine name', {
          description: 'Machine name does not match any registered machine',
        });
        setIsConnecting(false);
        return;
      }

      // Check availability
      const availability = await checkMachineAvailability(enteredMachineName);
      
      if (!availability.available) {
        if (availability.activeSession) {
          setMachineInUse(availability.activeSession);
          toast.error('Machine is currently in use');
        } else {
          toast.error('Machine unavailable');
        }
        setIsConnecting(false);
        return;
      }

      // Generate session ID
      const sessionId = crypto.randomUUID?.() || `session_${Date.now()}`;

      // Acquire lock
      const lockResult = await acquireSessionLock(
        enteredMachineName,
        user.id,
        user.email,
        user.name || null,
        sessionId
      );

      if (!lockResult.success) {
        toast.error('Could not start session', {
          description: lockResult.error || 'Machine may be in use',
        });
        setIsConnecting(false);
        return;
      }

      const trimmedMachineName = machineNameInput.trim();
      setMachineName(trimmedMachineName);
      await connect(sessionId, trimmedMachineName);
      
      toast.success('Connected successfully!', {
        description: `Session started on ${trimmedMachineName}`,
      });
    } catch (error) {
      console.error('Connection failed:', error);
      toast.error('Connection failed', {
        description: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    if (currentSession) {
      await releaseSessionLock(currentSession.id, 'user');
    }
    disconnect();
    setMachineNameInput('');
    setMachineInUse(null);
  };

  const handleEndSession = async () => {
    const sessionData = currentSession ? {
      sessionId: currentSession.id,
      machineName: currentSession.machineId,
      depositCount: currentSession.deposits.length,
      totalPoints: currentSession.deposits.reduce((sum, d) => sum + d.points, 0),
    } : null;

    if (currentSession) {
      await releaseSessionLock(currentSession.id, 'user');
    }
    endCurrentSession();
    
    if (sessionData && sessionData.depositCount > 0) {
      navigate('/claim-reward', { state: sessionData });
    } else {
      navigate('/dashboard');
    }
  };

  const handleBack = async () => {
    if (currentSession) {
      await handleDisconnect();
    }
    navigate('/dashboard');
  };

  const handleQuickDropDeposit = (points: number, material: string) => {
    toast.success('Deposit recorded!', {
      description: `${material} bottle processed`,
    });
    // Update session state if needed
  };

  // Load settings
  useEffect(() => {
    const loadSettings = async () => {
      const settings = await fetchDepositMethodSettings();
      setDepositSettings(settings);
    };
    loadSettings();
  }, []);

  // Cleanup
  useEffect(() => {
    return () => {
      const session = useSessionStore.getState().currentSession;
      if (session) {
        releaseSessionLock(session.id, 'user');
      }
      if (isConnected) {
        disconnect();
      }
    };
  }, []);

  // If connected and session active, show deposit UI
  if (currentSession && isConnected) {
    return (
      <MainLayout>
        <div className="container px-4 py-6 space-y-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleEndSession}
            className="mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            End Session & Return
          </Button>
          
          <DepositSessionUI onEndSession={handleEndSession} />
          
          {/* Deposit Mode Selection */}
          <Tabs value={depositMode} onValueChange={(v) => setDepositMode(v as any)} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="quick-drop" className="gap-2">
                <Zap className="h-4 w-4" />
                Quick Drop
              </TabsTrigger>
              <TabsTrigger value="standard">Standard Deposit</TabsTrigger>
            </TabsList>
            
            <TabsContent value="quick-drop" className="mt-4">
              <QuickDropMode
                machineName={machineName}
                userId={user?.id || ''}
                sessionId={currentSession.id}
                onDeposit={handleQuickDropDeposit}
              />
            </TabsContent>
            
            <TabsContent value="standard" className="mt-4">
              <DepositMethodSelector
                esp32Enabled={depositSettings.esp32_capture_enabled}
                imageUploadEnabled={depositSettings.image_upload_enabled}
                machineName={machineName}
                flaskServerUrl={depositSettings.flask_server_url}
                isMqttConnected={isConnected}
              />
            </TabsContent>
          </Tabs>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="container px-4 py-6 space-y-6">
        {/* Back Button */}
        <Button
          variant="ghost"
          size="sm"
          onClick={handleBack}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Dashboard
        </Button>

        {/* Connection Card */}
        <Card className="max-w-md mx-auto">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
              {isConnected ? (
                <Wifi className="h-8 w-8 text-primary" />
              ) : (
                <WifiOff className="h-8 w-8 text-muted-foreground" />
              )}
            </div>
            <CardTitle className="text-xl">Connect to Machine</CardTitle>
            <CardDescription>
              Enter the machine name to start your recycling session
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="machineName" className="text-sm font-medium text-foreground">
                Machine Name
              </label>
              <Input
                id="machineName"
                placeholder="e.g., RVM-001"
                value={machineNameInput}
                onChange={(e) => setMachineNameInput(e.target.value.toUpperCase())}
                disabled={isConnecting}
                className="text-center text-lg font-mono uppercase"
                maxLength={20}
              />
              <p className="text-xs text-muted-foreground text-center">
                Find the machine name on the RVM display
              </p>
            </div>

            {/* Machine In Use Warning */}
            {machineInUse && (
              <div className="p-4 rounded-lg bg-warning/10 border border-warning/30">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-warning">Machine In Use</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {machineInUse.user_name || 'Another user'} is currently using this machine.
                      <br />
                      Started: {new Date(machineInUse.started_at).toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {connectionError && (
              <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                <p className="text-sm text-destructive text-center">
                  {connectionError}
                </p>
              </div>
            )}

            <Button
              onClick={handleConnect}
              disabled={isConnecting || !machineNameInput.trim()}
              className="w-full"
              size="lg"
            >
              {isConnecting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Connecting...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 mr-2" />
                  Connect & Start Session
                </>
              )}
            </Button>

            {/* Connection Tips */}
            <div className="pt-4 border-t">
              <h4 className="text-sm font-medium text-foreground mb-2">Features:</h4>
              <ul className="text-xs text-muted-foreground space-y-1">
                <li className="flex items-center gap-2">
                  <CircleDot className="h-3 w-3 text-primary" />
                  Quick Drop Mode for institutional breaks
                </li>
                <li className="flex items-center gap-2">
                  <CircleDot className="h-3 w-3 text-primary" />
                  Standard deposit with instant validation
                </li>
                <li className="flex items-center gap-2">
                  <CircleDot className="h-3 w-3 text-primary" />
                  Points credited automatically
                </li>
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
};

export default Machine;
