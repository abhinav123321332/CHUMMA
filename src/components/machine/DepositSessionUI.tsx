import { useEffect, useState, useRef } from 'react';
import { 
  Recycle, 
  Coins, 
  Clock, 
  CheckCircle2,
  XCircle,
  Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { StatusBadge, MaterialBadge } from '@/components/ui/badge';
import { useSessionStore, DepositItem } from '@/stores/sessionStore';
import { cn } from '@/lib/utils';
import DepositConfirmationDialog from './DepositConfirmationDialog';
import { mqttService } from '@/services/mqttService';
import ImageProcessingOverlay from './ImageProcessingOverlay';

interface DepositSessionUIProps {
  onEndSession: () => void;
}

const DepositSessionUI = ({ onEndSession }: DepositSessionUIProps) => {
  const { 
    machineName, 
    currentSession, 
    depositCount, 
    maxDeposits,
    machineStatus,
    isConnected,
    processingImage,
    isProcessing
  } = useSessionStore();

  const [sessionDuration, setSessionDuration] = useState(0);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [lastDeposit, setLastDeposit] = useState<DepositItem | null>(null);
  const prevDepositCountRef = useRef(0);

  // Session timer
  useEffect(() => {
    if (!currentSession?.startTime) return;

    const startTime = new Date(currentSession.startTime).getTime();
    
    const interval = setInterval(() => {
      const now = Date.now();
      setSessionDuration(Math.floor((now - startTime) / 1000));
    }, 1000);

    return () => clearInterval(interval);
  }, [currentSession?.startTime]);

  // Detect new deposits and show confirmation dialog
  useEffect(() => {
    const currentDeposits = currentSession?.deposits || [];
    const currentCount = currentDeposits.length;
    
    if (currentCount > prevDepositCountRef.current && currentCount > 0) {
      // New deposit detected - show dialog (unless max deposits reached)
      const latestDeposit = currentDeposits[currentCount - 1];
      setLastDeposit(latestDeposit);
      
      // Only show dialog if not at max deposits
      if (depositCount < maxDeposits) {
        setShowConfirmDialog(true);
      }
    }
    
    prevDepositCountRef.current = currentCount;
  }, [currentSession?.deposits, depositCount, maxDeposits]);

  const handleContinue = () => {
    setShowConfirmDialog(false);
    
    // Publish MQTT message: user continues
    const prefix = 'greenark';
    const controlTopic = `${prefix}/${currentSession?.machineId}/control`;
    
    mqttService.publish(controlTopic, {
      type: 'user_continue',
      sessionId: currentSession?.id,
      depositCount: depositCount,
      timestamp: new Date().toISOString(),
    });
    
    console.log('[DepositSessionUI] Published user_continue to', controlTopic);
  };

  const handleEndSessionFromDialog = () => {
    setShowConfirmDialog(false);
    onEndSession();
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const progressPercent = (depositCount / maxDeposits) * 100;
  const totalPoints = currentSession?.deposits.reduce((sum, d) => sum + d.points, 0) || 0;

  const isSessionComplete = depositCount >= maxDeposits;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Connection Status Header */}
      <Card className="overflow-hidden">
        <div className={cn(
          "p-4 flex items-center justify-between",
          isConnected ? "bg-success/10" : "bg-destructive/10"
        )}>
          <div className="flex items-center gap-3">
            <div className={cn(
              "h-3 w-3 rounded-full animate-pulse-soft",
              isConnected ? "bg-success" : "bg-destructive"
            )} />
            <div>
              <p className="font-medium text-foreground">
                {isConnected ? 'Connected' : 'Disconnected'}
              </p>
              <p className="text-sm text-muted-foreground font-mono">
                {machineName}
              </p>
            </div>
          </div>
          <StatusBadge status={machineStatus} />
        </div>
      </Card>

      {/* Session Stats */}
      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4 text-center">
            <Recycle className="h-5 w-5 mx-auto text-primary mb-1" />
            <p className="text-2xl font-bold text-foreground">{depositCount}/{maxDeposits}</p>
            <p className="text-xs text-muted-foreground">Deposits</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4 text-center">
            <Coins className="h-5 w-5 mx-auto text-accent mb-1" />
            <p className="text-2xl font-bold text-foreground">{totalPoints}</p>
            <p className="text-xs text-muted-foreground">Points</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4 text-center">
            <Clock className="h-5 w-5 mx-auto text-secondary mb-1" />
            <p className="text-2xl font-bold text-foreground">{formatDuration(sessionDuration)}</p>
            <p className="text-xs text-muted-foreground">Duration</p>
          </CardContent>
        </Card>
      </div>

      {/* Progress Card */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center justify-between">
            <span>Session Progress</span>
            <span className="text-sm font-normal text-muted-foreground">
              {depositCount} of {maxDeposits}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Progress value={progressPercent} className="h-3" />
          
          {/* Deposit slots */}
          <div className="flex justify-center gap-2">
            {Array.from({ length: maxDeposits }).map((_, index) => (
              <div
                key={index}
                className={cn(
                  "h-10 w-10 rounded-full flex items-center justify-center transition-all duration-300",
                  index < depositCount
                    ? "bg-primary text-primary-foreground scale-100"
                    : "bg-muted text-muted-foreground scale-90"
                )}
              >
                {index < depositCount ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : (
                  <span className="text-sm font-medium">{index + 1}</span>
                )}
              </div>
            ))}
          </div>

          {isSessionComplete && (
            <div className="p-3 rounded-lg bg-success/10 border border-success/20 text-center">
              <p className="text-sm font-medium text-success">
                🎉 Session complete! Maximum deposits reached.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Waiting for deposits indicator OR Image processing overlay */}
      {!isSessionComplete && (
        isProcessing && processingImage ? (
          <ImageProcessingOverlay imageUrl={processingImage} />
        ) : (
          <Card>
            <CardContent className="p-6 text-center">
              <div className="h-16 w-16 mx-auto mb-4 rounded-full bg-primary/10 flex items-center justify-center">
                <Loader2 className="h-8 w-8 text-primary animate-spin" />
              </div>
              <h3 className="font-semibold text-foreground mb-1">Waiting for deposits...</h3>
              <p className="text-sm text-muted-foreground">
                Insert plastic bottles or metal cans into the machine
              </p>
            </CardContent>
          </Card>
        )
      )}

      {/* Recent Deposits */}
      {currentSession && currentSession.deposits.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Recent Deposits</CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => useSessionStore.getState().clearDeposits()}
                className="text-xs text-muted-foreground hover:text-destructive"
              >
                Clear All
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {currentSession.deposits.slice().reverse().map((deposit) => (
                <div
                  key={deposit.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/50 animate-slide-up"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">
                      {deposit.material === 'plastic' ? '🧴' : '🥫'}
                    </span>
                    <div>
                      <MaterialBadge material={deposit.material} />
                      <p className="text-xs text-muted-foreground mt-1">
                        {new Date(deposit.timestamp).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-accent">+{deposit.points}</p>
                    <p className="text-xs text-muted-foreground">points</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Action Buttons */}
      <div className="flex gap-3">
        <Button
          variant="outline"
          onClick={onEndSession}
          className="flex-1"
          size="lg"
        >
          <XCircle className="h-4 w-4 mr-2" />
          End Session
        </Button>
        {isSessionComplete && (
          <Button
            onClick={onEndSession}
            className="flex-1"
            size="lg"
          >
            <CheckCircle2 className="h-4 w-4 mr-2" />
            Finish & View Points
          </Button>
        )}
      </div>

      {/* Confirmation Dialog */}
      <DepositConfirmationDialog
        isOpen={showConfirmDialog}
        deposit={lastDeposit ? { material: lastDeposit.material, points: lastDeposit.points } : null}
        onContinue={handleContinue}
        onEndSession={handleEndSessionFromDialog}
      />
    </div>
  );
};

export default DepositSessionUI;
